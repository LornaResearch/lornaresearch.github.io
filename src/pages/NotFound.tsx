import { Link } from "react-router-dom";
import { useLang } from "../i18n/lang";

export default function NotFound() {
  const { t } = useLang();
  return (
    <section className="mx-auto max-w-[1440px] px-6 pt-48 pb-32 md:px-10">
      <p className="meta text-signal-deep"><span className="normal-case">0x194</span> / {t.notFound.label}</p>
      <h1 className="display mt-6 text-[clamp(4rem,12vw,10rem)]">{t.notFound.title}</h1>
      <Link to="/publications" className="meta link-line mt-10 inline-block pb-1">
        {t.notFound.back}
      </Link>
    </section>
  );
}
