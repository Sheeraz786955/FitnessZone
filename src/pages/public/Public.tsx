import { useApp } from "../../stores/app";
import { Site } from "./Site";

import { Brand } from "../../components/ui";
import { Plate } from "../../assets/Plate";
import { Login } from "../../features/Login";
export function Public({ title }: { title: string }) {
  const s = useApp((x) => x.data!.settings);
  if (title !== "Login") return <Site title={title} />;
  return (
    <main className="public">
      <section className="hero">
        <Brand />
        {s.logo ? (
          <img className="plate object-contain p-14" src={s.logo} alt="" />
        ) : (
          <Plate />
        )}
        <div className="slogan">
          <div className="eyebrow">{s.gymName}</div>
          {s.tagline}
        </div>
      </section>
      <section className="access">
        <Login />
      </section>
    </main>
  );
}
