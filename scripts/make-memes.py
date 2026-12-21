#!/usr/bin/env python3
"""Article memes, on classic templates (scripts/meme-templates, from imgflip).

Run: python3 scripts/make-memes.py [key prefix, e.g. netdata/]
Needs ImageMagick 7 (`magick`) and the Noto Sans fonts. Edit MEMES to change captions; each meme
is written as public/images/articles/<key>.<lang>.webp, the key being "<article folder>/<name>".
"""
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATES = ROOT / "scripts/meme-templates"
OUT = ROOT / "public/images/articles"
PLAIN = "/usr/share/fonts/noto/NotoSans-Bold.ttf"  # black text on light areas
IMPACT = "/usr/share/fonts/noto/NotoSans-ExtraCondensedBlack.ttf"  # white capitals, black outline
WIDTH = 760

# Boxes are (x, y, w, h, style[, rotation]) in template pixels; captions follow box order.
MEMES = {
    "netdata/meme-drake": {
        "template": "drake.jpg",
        "boxes": [(630, 40, 540, 520, "plain"), (630, 640, 540, 520, "plain")],
        "fr": ["Relire le moteur de requêtes de Netdata ligne par ligne", "Laisser ASan relire à ma place pendant que je dors"],
        "en": ["Reading Netdata's query engine line by line", "Letting ASan do the reading while I sleep"],
    },
    "netdata/meme-gru": {
        "template": "gru.jpg",
        "boxes": [(200, 36, 132, 180, "plain"), (550, 36, 132, 180, "plain"), (200, 264, 132, 150, "plain"), (550, 264, 132, 150, "plain")],
        "fr": ["Grouper les dimensions", "Les réduire avec cardinality_limit", "Relire leurs noms pour options=details", "Relire leurs noms pour options=details"],
        "en": ["Group the dimensions", "Fold them with cardinality_limit", "Read their names back for options=details", "Read their names back for options=details"],
    },
    "netdata/meme-fine": {
        "template": "fine.jpg",
        "top_bar": 120,
        "boxes": [(24, 14, 532, 96, "plain")],
        "fr": ["Le build release, juste après cardinality_limit=5 :"],
        "en": ["The release build, right after cardinality_limit=5:"],
    },
    "netdata/meme-panik": {
        "template": "panik.png",
        "boxes": [(18, 20, 280, 255, "plain"), (18, 315, 280, 255, "plain"), (18, 610, 280, 255, "plain")],
        "fr": ["La réponse JSON contient des octets non imprimables", "C'est juste des bouts de chaînes du tas", "Il y a aussi des pointeurs vers [heap] et libc"],
        "en": ["The JSON response has non-printable bytes in it", "It's just bits of heap strings", "There are also pointers into [heap] and libc"],
    },
    "netdata/meme-buttons": {
        "template": "twobuttons.jpg",
        "boxes": [(62, 66, 160, 84, "plain", -12), (272, 50, 150, 70, "plain", -12), (40, 700, 520, 120, "impact")],
        "fr": ["Itérer sur r->d", "Itérer sur qt->query.used", "jsonwrap-v1.c"],
        "en": ["Iterate over r->d", "Iterate over qt->query.used", "jsonwrap-v1.c"],
    },
    "netdata/meme-boyfriend": {
        "template": "boyfriend.jpg",
        "boxes": [(140, 560, 380, 140, "impact"), (560, 470, 330, 130, "impact"), (890, 560, 290, 140, "impact")],
        "fr": ["Une STRING déjà libérée", "Le formateur JSON", "Le RRDR réduit"],
        "en": ["An already freed STRING", "The JSON formatter", "The reduced RRDR"],
    },
    "marshall-ble-re/meme-boyfriend": {
        "template": "boyfriend.jpg",
        "boxes": [(140, 560, 380, 140, "impact"), (560, 470, 330, 130, "impact"), (890, 560, 290, 140, "impact")],
        "fr": ["Le canal GATT BLE", "Moi", "L'audio A2DP qui marche déjà"],
        "en": ["The BLE GATT channel", "Me", "A2DP audio that already works"],
    },
    "marshall-ble-re/meme-drake": {
        "template": "drake.jpg",
        "boxes": [(630, 40, 540, 520, "plain"), (630, 640, 540, 520, "plain")],
        "fr": ["Lire la doc BlueZ sur l'authentification", "2 h de debug pour un agent D-Bus manquant"],
        "en": ["Reading the BlueZ docs on authentication", "2 hours of debugging for one missing D-Bus agent"],
    },
    "marshall-ble-re/meme-fine": {
        "template": "fine.jpg",
        "top_bar": 120,
        "boxes": [(24, 14, 532, 96, "plain")],
        "fr": ["Moi, juste après le « Invalid Length » de la caractéristique EQ :"],
        "en": ["Me, right after the EQ characteristic says \"Invalid Length\":"],
    },
    "dirty-frag-pagecache/meme-fine": {
        "template": "fine.jpg",
        "top_bar": 120,
        "boxes": [(24, 14, 532, 96, "plain")],
        "fr": ["Le noyau, en train de déchiffrer dans son propre page cache :"],
        "en": ["The kernel, decrypting straight into its own page cache:"],
    },
    "dirty-frag-pagecache/meme-drake": {
        "template": "drake.jpg",
        "boxes": [(630, 40, 540, 520, "plain"), (630, 640, 540, 520, "plain")],
        "fr": ["Appeler skb_cow_data() avant de modifier", "Déchiffrer directement dans le page cache de /usr/bin/su"],
        "en": ["Calling skb_cow_data() before writing", "Decrypting straight into the page cache of /usr/bin/su"],
    },
    "dirty-frag-pagecache/meme-pikachu": {
        "template": "pikachu.png",
        "top_bar": 200,
        "boxes": [(40, 20, 1274, 160, "plain")],
        "fr": ["execve(/usr/bin/su) après l'exploit :"],
        "en": ["execve(/usr/bin/su) after the exploit:"],
    },
    "sudo-logsrvd-cve-2026-149763/meme-fine": {
        "template": "thisisfine.jpg",
        "boxes": [(20, 246, 560, 84, "impact")],
        "fr": ["Le serveur d'audit qui journalise sa propre mort"],
        "en": ["The audit server logging its own death"],
    },
    "sudo-logsrvd-cve-2026-149763/meme-same": {
        "template": "samepicture.jpg",
        "top_bar": 90,
        "boxes": [(20, 10, 760, 70, "plain"), (14, 140, 200, 64, "impact"), (226, 140, 160, 64, "impact")],
        "fr": ["handle_restart() devant deux états RUNNING :", "Session acceptée", "Session redémarrée"],
        "en": ["handle_restart() looking at two RUNNING states:", "Accepted session", "Restarted session"],
    },
    "sudo-logsrvd-cve-2026-149763/meme-pikachu": {
        "template": "pikachu.png",
        "top_bar": 200,
        "boxes": [(40, 20, 1274, 160, "plain")],
        "fr": ["sudo_logsrvd après un simple Restart + Exit :"],
        "en": ["sudo_logsrvd after a simple Restart + Exit:"],
    },
}


def text_layer(text: str, w: int, h: int, style: str, rotation: float, path: Path) -> None:
    """Text fitted to a w x h box (ImageMagick picks the point size)."""
    if style == "plain":
        cmd = ["magick", "-background", "none", "-font", PLAIN, "-fill", "black", "-size", f"{w}x{h}", "-gravity", "center", f"caption:{text}"]
        subprocess.run([*cmd, "-rotate", str(rotation), str(path)], check=True)
        return
    # The outline is the fill's own shape, dilated, so the two always line up.
    fill = path.with_suffix(".f.png")
    subprocess.run(["magick", "-background", "none", "-font", IMPACT, "-fill", "white", "-size", f"{w}x{h}", "-gravity", "center",
                    f"caption:{text.upper()}", "-bordercolor", "none", "-border", "8", str(fill)], check=True)
    subprocess.run(["magick", str(fill), "(", "+clone", "-fill", "black", "-colorize", "100", "-channel", "A",
                    "-morphology", "Dilate", "Disk:4", "+channel", ")", "+swap", "-background", "none", "-layers", "merge",
                    "-rotate", str(rotation), str(path)], check=True)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        t = Path(tmp)
        for name, m in MEMES.items():
            if not name.startswith(sys.argv[1] if len(sys.argv) > 1 else ""):
                continue
            base = t / f"{name.replace('/', '-')}.png"
            prep = ["magick", str(TEMPLATES / m["template"])]
            if m.get("top_bar"):
                prep += ["-background", "white", "-gravity", "north", "-splice", f"0x{m['top_bar']}"]
            subprocess.run([*prep, str(base)], check=True)
            for lang in ("fr", "en"):
                cmd = ["magick", str(base)]
                for i, (box, text) in enumerate(zip(m["boxes"], m[lang], strict=True)):
                    x, y, w, h, style, *rot = box
                    layer = t / f"{name.replace('/', '-')}-{i}.png"
                    text_layer(text, w, h, style, rot[0] if rot else 0, layer)
                    cmd += [str(layer), "-gravity", "northwest", "-geometry", f"+{x}+{y}", "-composite"]
                out = OUT / f"{name}.{lang}.webp"
                out.parent.mkdir(parents=True, exist_ok=True)
                subprocess.run([*cmd, "-resize", f"{WIDTH}x>", "-quality", "82", str(out)], check=True)
                print(out.relative_to(ROOT), out.stat().st_size // 1024, "KiB")


if __name__ == "__main__":
    main()
