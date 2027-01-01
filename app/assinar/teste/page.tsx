import { connection } from "next/server";
import { SignatureReview } from "../signature-review";

export const metadata = { title: "Teste de assinatura", robots: { index: false, follow: false } };

export default async function PracticePage() {
  await connection();
  return <SignatureReview rehearsal />;
}
