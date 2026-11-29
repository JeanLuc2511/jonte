import type { Metadata } from "next";
import { Beispiel, Seitenkopf } from "@/components/Bausteine";
import { Planer } from "@/components/energieplaner/Planer";

export const metadata: Metadata = {
  title: "Energieplaner",
  description: "Strom und Wasser für deinen Camper planen: Batterie, Solar, Ladebooster, Kabel und Sicherungen – in sieben Schritten, mit 3D-Modell.",
};

export default async function EnergieplanerSeite({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  return (
    <>
      <Seitenkopf eyebrow="Energieplaner" titel="Strom im Van. Einmal sauber durchgeplant.">
        <p>Sieben Schritte, dann weißt du, welche Batterie, wie viel Solar und welche Kabel du brauchst. Ohne Konto, ohne Ausmessen. <Beispiel>Richtwerte und Beispielpreise</Beispiel></p>
      </Seitenkopf>
      <Planer start={{ fahrzeug: q.fahrzeug, laenge: q.laenge ? Number(q.laenge) : undefined }} />
    </>
  );
}
