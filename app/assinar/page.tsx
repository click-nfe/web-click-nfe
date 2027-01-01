import { connection } from "next/server";
import { SignatureReview } from "./signature-review";

export const metadata = { title: "Assinar NF-e", robots: { index: false, follow: false } };

export default async function SignPage() {
  // The CSP nonce is unique to each signing session.
  await connection();
  return <SignatureReview />;
}
