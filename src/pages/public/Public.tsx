import { Site } from "./Site";

import { Brand } from "../../components/ui";
import { Plate } from "../../assets/Plate";
import { Login } from "../../features/Login";
export function Public({ title }: { title: string }) {
  if (title !== "Login") return <Site title={title} />;
  return (
    <main className="public">
      <section className="hero">
        <Brand />
        <Plate />
        <div className="slogan">
          <div className="eyebrow">FitZone Fitness</div>Train. Transform.
          <br />
          <b>Achieve.</b>
        </div>
      </section>
      <section className="access">
        <Login />
      </section>
    </main>
  );
}
