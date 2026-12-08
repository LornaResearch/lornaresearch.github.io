## Where it started

I own a pair of Marshall Motif II ANC earbuds and a Marshall WILLEN speaker. Marshall does not ship a Linux app. The official Android app lets you switch the ANC mode, change the equalizer, check the battery: basic stuff, but useful. On Linux: nothing. Bluetooth audio works, and that is where the comfort ends.

The obvious fix: reverse engineer the protocol the official app speaks, and reimplement it. Every Marshall device is made by **Zound Industries**, a Swedish company that also produces the Urbanears and Adidas headphones brands. That meant a single BLE protocol covers the whole range, which was good news for the scope of the project.

What I did not know yet: the road from "I open jadx" to "the app works" would go through several hours of debugging cryptic BlueZ errors, a discovery about the EQ encoding that comes straight from the Kotlin bytecode, and a BLE authentication question I had completely missed at the start.

## Bluetooth anatomy of a Marshall

Something that is not obvious at first: Bluetooth earbuds like the Motif II ANC expose **two distinct transports**, not one.

- **BR/EDR** (Bluetooth Classic) with a public address. This is what carries the audio over A2DP/HFP, and what the system audio manager sees.
- **BLE** with a separate address (public or random depending on the model). This is where the GATT control channel lives. ANC, EQ, battery, firmware: everything goes through it.

BlueZ creates two separate entries in its D-Bus object list for the same physical device: one for the classic transport, one for BLE. Look the device up by name and both match, but only the BLE entry has GATT characteristics. That cost me a fair bit of searching before I understood why the audio connection worked while the commands went nowhere.

![Distracted Boyfriend: me turning towards the BLE GATT channel while A2DP audio already works](/images/articles/marshall-ble-re/meme-boyfriend.en.webp)

> BlueZ sometimes shows the BLE entry with a `[LE]` suffix in its Alias when both transports coexist, but not always. The most reliable way to tell them apart: look for the entry that has GATT characteristics registered after connecting.

Zound Industries service and characteristic UUIDs follow a very specific pattern:

*Zound Industries UUID format*

```
0000{CODE}-1337-1dea-feed-c0ffee70c0de

Exemples :
  00000013-1337-1dea-feed-c0ffee70c0de  -> ANC configuration
  00000017-1337-1dea-feed-c0ffee70c0de  -> Equalizer settings
  0000001c-1337-1dea-feed-c0ffee70c0de  -> Party mode
```

The `0xC0FFEE` in the suffix is deliberate. So is `1337-1dea`. Zound Industries clearly had fun with its UUIDs.

## Reverse engineering the Android APK

Marshall's Android app is `com.zoundindustries.marshallbt`. I grab the latest APK (v3.7.1 at the time), open it in **jadx**, and start digging.

### Finding the UUIDs

First step: a plain grep for the Zound suffix across the decompiled code.

*Searching the decompiled code*

```
grep -r "c0ffee70c0de" .
```

That leads straight to a constants class mapping every UUID code to a readable name. This is where the full characteristic list comes from: ANCConfiguration (0x0013), EqualizerSettings (0x0017), VolumeLimit (0x0008), TouchLock (0x0014), and about thirty more.

### The FeatureManager: which device supports what

The most useful part of the decompiled code is a `FeatureManager` class that defines, per device type, which features are supported. Devices are identified by internal constants there: SAXON for the Motif II ANC, for example. You can clearly see that SAXON has CTKD (Cross-Transport Key Derivation) but no IMPLICIT_BOND, which will matter for authentication.

The decompiled Kotlin is readable, even if jadx sometimes produces generic variable names. Everything that matters is there: per-model feature flags, enum values, and above all the command encoding methods.

### The EQ enum values

In the decompiled code, the EQ presets are defined in an enum. Order matters: FLAT = 0, CUSTOM = 1, ROCK = 2, METAL = 3, POP = 4, HIP_HOP = 5, ELECTRONIC = 6, JAZZ = 7, BASS_BOOST = 8, MID_BOOST = 9, TREBLE_BOOST = 10, LOUD_PUSH_WORKOUT = 11.

> I first swapped FLAT and CUSTOM in my implementation: CUSTOM = 0, FLAT = 1. The app worked, but every preset was off by one. Exactly the kind of mistake you do not see on the first test unless you compare against the official app.

## BLE authentication: the bug that eats two hours

First attempt at connecting to the earbuds from Go over D-Bus/BlueZ. I find the device, call `Device1.Connect()`, it goes through. But as soon as I try to write to a GATT characteristic, I get this:

*Result*

```
org.bluez.Error.Failed: No agent available for request type 2
```

![Drake: no to reading the BlueZ docs on authentication, yes to two hours of debugging to find the D-Bus agent](/images/articles/marshall-ble-re/meme-drake.en.webp)

Not very explicit. After some searching I understood what was going on: the earbuds require BLE pairing before granting access to protected characteristics. And to handle that pairing, BlueZ needs an **authentication agent** registered on the D-Bus bus.

"Request type 2" means **NoInputNoOutput**, BLE's Just Works mode. The device has no screen and no keyboard, so it accepts any connection without a PIN. But BlueZ does not do that on its own: it looks for a registered agent to validate the procedure, and if there is none, it refuses.

### The fix: register a NoInputNoOutput agent

You export a D-Bus object implementing the `org.bluez.Agent1` interface, register it with `AgentManager1` with the `NoInputNoOutput` capability, and make it the default agent. From then on, when BlueZ needs to validate Just Works, it calls the agent, which silently accepts.

*Registering the BlueZ agent (Go)*

```
// L'agent implémente org.bluez.Agent1 avec des méthodes vides
type agent struct{}

func (a *agent) RequestConfirmation(_ dbus.ObjectPath, _ uint32) *dbus.Error {
    return nil  // Just Works : on accepte sans confirmation
}
// ... autres méthodes de l'interface

func registerAgent(conn *dbus.Conn) error {
    conn.Export(agentInstance, agentPath, "org.bluez.Agent1")
    conn.Export(introspect.NewIntrospectable(agentInstance), agentPath,
        "org.freedesktop.DBus.Introspectable")

    mgr := conn.Object("org.bluez", "/org/bluez")
    mgr.Call("org.bluez.AgentManager1.RegisterAgent", 0, agentPath, "NoInputNoOutput")
    mgr.Call("org.bluez.AgentManager1.RequestDefaultAgent", 0, agentPath)
    return nil
}
```

Then call `Device1.Pair()` with a 15 second timeout. If the earbuds are not paired yet, BlueZ contacts the agent, which confirms automatically. After that the bond is stored, and later connections no longer go through this step.

> You also need `SecureConnections = on` in `/etc/bluetooth/main.conf`. Without it, some Marshall firmwares refuse pairing with a different security error. It is the default on most recent distros, but it is worth checking.

## The GATT characteristics that matter

Once connected and paired, the GATT characteristics are reachable. Here are the main ones I implemented:

| UUID (code) | Name | Description |
| --- | --- | --- |
| `0x0013` | ANCConfiguration | 1 byte: 0x00 = Off, 0x01 = ANC, 0x02 = Transparency |
| `0x0017` | EqualizerSettings | 3 bytes to assign, 2 to activate (see the EQ section) |
| `0x2a19` | BatteryLevel | Standard BT: 1 byte, percentage 0-100 |
| `0x2a24` | ModelName | Standard BT: UTF-8 string |
| `0x2a26` | FirmwareRevision | Standard BT: UTF-8 string |

The standard BT characteristics (battery, model, firmware) follow the usual GATT format and work with any BLE device: no need to dig them out of the APK. The proprietary Zound characteristics, on the other hand, need RE.

The Motif II ANC chipset is an **Airoha SoC**. I infer that from an `AirohaBLE` string hidden in some proprietary UUIDs (see the security observations below), not from a teardown. The exact part (the AB1565, a BT 5.2 chip with ANC, is a plausible candidate) I have not confirmed by opening the earbuds. Either way, the Zound SDK abstracts the chipset away, so the protocol stays hardware independent.

## The EQ encoding

ANC was trivial: one byte, three values. The EQ gave me more trouble.

My first, logical attempt: write the preset index straight to characteristic 0x0017. One byte, value = preset index. The earbuds answer `Invalid Length`.

![This is fine: right after getting Invalid Length](/images/articles/marshall-ble-re/meme-fine.en.webp)

### What the Kotlin code actually says

Digging into the decompiled code, I find two distinct operations to change the EQ. The Zound protocol calls them **ASSIGN_STEP_PRESET** then **CHANGE_ACTIVE_STEP**.

The "step" concept is an abstraction that comes from the device being able to store several EQ configurations and switch between them. The step index is always 0 in normal use.

*EQ encoding: two successive writes*

```
// Opération 1 : ASSIGN_STEP_PRESET
// [0x01, stepIndex, presetId]
func EncodeEQAssign(preset EQPreset) []byte {
    return []byte{0x01, 0x00, byte(preset)}
}

// Opération 2 : CHANGE_ACTIVE_STEP
// [0x00, stepIndex]
func EncodeEQActivate() []byte {
    return []byte{0x00, 0x00}
}

// Usage
client.Write(CharEqualizerSettings, EncodeEQAssign(EQRock))
client.Write(CharEqualizerSettings, EncodeEQActivate())
```

Both writes go to the same characteristic. The first byte selects the operation: `0x01` to assign a preset to a step, `0x00` to activate a step. Without the second write, the device stores the preset but does not apply it.

> Two writes on the same characteristic is a common design in BLE audio SDKs. It gives the firmware atomic transitions: prepare the preset, then activate it. Without it, a preset change could be heard halfway through if the app is slow.

## The Linux app: CLI and GUI

Once I understood the protocol, I wrote the implementation in Go, with two interfaces: a CLI and a GUI. The CLI first, to check that every command works without any UI friction. The GUI next, because opening a terminal to switch the ANC mode is fine, but not very practical day to day.

### Project layout

*Layout of the marshall-linux project*

```
marshall-linux/
  cmd/marshall/         -> CLI
  internal/
    ble/bluez.go        -> connexion D-Bus, scan, pairing, GATT
    protocol/uuids.go   -> toutes les constantes UUID
    protocol/commands.go -> encodage des commandes
    device/device.go    -> abstraction haut niveau
  frontend/src/         -> UI Svelte
  app.go                -> bindings Wails
  main.go               -> entrée Wails
```

The `ble/bluez.go` layer handles everything D-Bus: connecting to the BlueZ daemon, scanning for devices, registering the agent, pairing, and reading and writing GATT characteristics. The rest of the code never touches D-Bus directly.

### The CLI

*CLI usage*

```
marshall <nom|adresse> <commande> [args]

Commandes :
  info                          Modèle, firmware, batterie, mode ANC
  anc [off|anc|transparency]    Lire ou écrire le mode ANC
  eq <preset>                   Changer le preset EQ
  battery                       Niveau de batterie
  scan                          Lister les caractéristiques GATT

Exemples :
  marshall "MOTIF II A.N.C." info
  marshall "MOTIF II A.N.C." anc transparency
  marshall "MOTIF II A.N.C." eq rock
```

### The GUI with Wails

For the GUI I used **Wails v2**, the Go counterpart of Tauri. The backend is plain Go, the frontend is Svelte. Wails exposes the Go methods to the frontend through generated bindings, and everything compiles into a single binary.

The UI is deliberately minimal: dark theme, no emoji, SVG icons. You connect through a Bluetooth scan: the app lists the devices it finds, you click yours, done.

## Handling several devices

The second device I tested was my Marshall WILLEN speaker. First surprise: the app crashes with `characteristic 00000017-... not found`.

Makes sense: the WILLEN is a Bluetooth speaker. No ANC mode, not the same EQ as earbuds. The available characteristics depend on the model.

The fix: after connecting, ask the device which characteristics it really has, and only show the matching UI sections. No more crash, and the interface adapts to the device.

*Detecting capabilities after connecting (Go)*

```
func (a *App) GetCapabilities() *Capabilities {
    if a.dev == nil {
        return &Capabilities{}
    }
    set := map[string]bool{}
    for _, uuid := range a.dev.ListCharacteristics() {
        set[uuid] = true
    }
    return &Capabilities{
        HasANC:     set[protocol.CharANCConfiguration],
        HasEQ:      set[protocol.CharEqualizerSettings],
        HasBattery: set[protocol.CharBatteryLevel],
        // ...
    }
}
```

On the Svelte side, the ANC and EQ sections sit inside `{#if caps.hasANC}` and `{#if caps.hasEQ}` blocks. If neither is available, a small message says the device has no advanced controls.

> Detecting characteristics is sturdier than hardcoding per model. If a new Marshall ships with an extra characteristic, the app will expose it as soon as the read/write logic exists, without maintaining a list of known models.

### BLE scanning and the BlueZ cache

A practical detail about discovery: when earbuds or a speaker are connected over classic Bluetooth for audio, their BLE interface does not necessarily advertise all the time. BlueZ does keep known devices in its cache, though.

So at startup the app does two things in parallel: read the BlueZ cache right away (instant, shows the devices it already knows), and run an 8 second BLE scan in the background to find new ones. The WILLEN shows up from the cache even when it is not actively advertising.

## Documenting the protocol

Alongside the implementation, I documented everything I found in a separate repo: [marshall-protocol](https://github.com/c0ffee-audio/marshall-protocol). Full UUIDs, command encoding, enum values, firmware table per model, authentication mechanism: everything that was reversed.

The idea is that anyone who wants to implement the protocol in another language does not have to redo the RE from scratch. The repo is separate from the app so it can be reused on its own.

## Going further: a few security observations

Once you understand the protocol, it is hard not to look at what it means for security. I wrote a few small tools to probe my own devices. Three observations, with different levels of certainty: I would rather be honest about what is proven and what still needs confirming.

### Observation 1: trackable passively, without connecting

A plain passive BLE scan is enough to spot my Marshalls without ever connecting to them. More importantly: the Motif II exposes a **fixed public Bluetooth address** on its classic transport, plus a **manufacturer company ID** (`0x065a`, registered with the Bluetooth SIG to **Marshall Group AB**, the entity that succeeded Zound Industries) in its manufacturer data. An address that never changes is a permanent tracking identifier.

*Passive scan: my devices and the neighbourhood*

```
[!] 00:25:D1:41:DF:69  MOTIF II A.N.C.       RSSI 0dBm
      adresse    : PUBLIC (traçable en permanence)
      ZOUND      : nom produit Marshall/Zound: MOTIF
[!] C8:E0:09:EA:5B:AF  MOTIF II A.N.C. [LE]  RSSI -59dBm
      adresse    : STATIC-RANDOM (traçable jusqu'au reboot)
      vendor IDs : 0x065a
    7E:F5:69:6B:52:BB  (anonyme)             RSSI -60dBm
      adresse    : RPA (rotative, privacy ok)
      vendor IDs : 0x004c
```

The contrast is stark within the same scan: every Apple device around (vendor `0x004c`) rotates its address through RPAs (Resolvable Private Addresses) precisely to prevent this kind of tracking. Marshall broadcasts a fixed MAC and the product name in the clear. A passive BLE sensor at the entrance of a building can tell "this person wears Motif IIs" and follow them by their address: no connection, no consent.

> How I classify trackability: for a random address, the two most significant bits of the first byte decide (Bluetooth Core spec). `11` = static random (stable until reboot), `01` = RPA (rotating), `00` = non-resolvable. A public address is burned in for life.

### Observation 2: the GATT server declares no encryption

Enumerating the permissions of every characteristic surprised me: out of 41 characteristics, **16 are declared writable without any encryption flag**. Not a single `encrypt-authenticated-write`, not one `secure-write`. Everything is plain `read, write, notify`, proprietary control characteristics included: ANC, EQ, audio control, touch lock.

An honest caveat on that count: some of those 16 are writable *by design*, notably the `fe2c12xx` characteristics that belong to **Google Fast Pair** (service `0xFE2C`, where writing the Account Key is part of the pairing protocol). What interests me are the proprietary Zound control characteristics, which drive the device's behaviour and have no obvious reason to be open.

*Declared GATT permissions (excerpt)*

```
[!] 00000013-... (ANC config)  flags: read, write, notify
[!] 00000017-... (EQ)          flags: read, write, notify
[!] 00000009-... (AudioCtrl)   flags: read, write, notify
[!] 00000014-... (TouchLock)   flags: read, write, notify
[*] 41 caracteristiques, 16 ecrivables sans auth forte declaree
```

A fun detail along the way: some proprietary characteristics have a UUID whose bytes, decoded as ASCII, read `CHAR-.0AirohaBLE` (the `.` is a non-printable byte, the `0` a counter that increments from one characteristic to the next). The chip vendor Airoha gives itself away right down to its identifiers.

> Careful with the interpretation: these flags are what the GATT server *declares*. That does not yet prove an unpaired device can actually write: the firmware could enforce bonding at a higher level. Testing it properly needs an initiator that has **never** been paired (a second adapter, an ESP32...). Doing it from my machine, which has already been paired, would prove nothing. That is the logical next step of this work.

### Observation 3: stateless commands, silent reconnection

The protocol commands are deterministic and stateless: `[0x01, 0x00, presetId]` always means the same thing, with no nonce, no counter, no challenge. And once the bond exists, BlueZ keeps it even after disconnecting. In practice: I disconnected my earbuds from the computer, then a small local program **reconnected on its own** with the stored bond and changed the ANC mode, without any prompt or interaction.

I want to be clear about the exact scope of this last observation: it shows that an already paired local process can drive the device silently, not that a remote attacker can. The distinction matters, and it is exactly where documented attacks like **BLESA** (BLE Spoofing Attack, WOOT 2020) get interesting: they target the reconnection phase, where many clients do not re-authenticate the server.

### Next: testing for real

To turn these observations into real conclusions, the right tooling exists and is documented. I am writing it down here as much for myself as for anyone who wants to dig:

- **GATTacker** / **BtleJuice**: BLE MITM frameworks to clone the peripheral, intercept, and replay or modify GATT writes.
- **nRF52840 sniffer** or **Ubertooth** + Wireshark: capture over-the-air traffic for a real replay, not a replay from an already bonded client.
- **crackle** (Mike Ryan): break legacy BLE pairing and decrypt the traffic.
- **ESP32 / nRF52840** as a never-paired GATT client: the decisive test for observation 2.
- On the academic side: Becker et al., *Tracking Anonymized Bluetooth Devices* (PETS 2019), the reference on address-based tracking, which lines up with observation 1.

> All of this was done on my own hardware, to understand and document the protocol. None of these tools was ever pointed at anyone else's devices, and that is the only correct way to approach this kind of research.

## What I take away from it

Reversing the APK itself was not the hard part. jadx decompiles Kotlin well, the Zound code is structured, the constant names are expressive. What took time was understanding the BlueZ/D-Bus layer, and in particular the NoInputNoOutput agent business, which I did not know about.

What this project taught me about BLE: BLE devices are not passive pipes. They have their own authentication logic, their own constraints on the order of operations, and the OS and BT stack interpret a lot underneath what you see. BlueZ documentation on the subject is sparse; the most effective approach is still reading the D-Bus logs and grepping the bluez source.

As for the project itself: the app works, the earbuds respond, so does the speaker, and ANC and EQ can be controlled from Linux. That is what I wanted in the first place.

The two repos: [marshall-linux](https://github.com/c0ffee-audio/marshall-linux) (the app) and [marshall-protocol](https://github.com/c0ffee-audio/marshall-protocol) (the protocol docs).
