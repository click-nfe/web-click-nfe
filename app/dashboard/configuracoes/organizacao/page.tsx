import type { Metadata } from "next";
import { OrganizationProfile } from "@/components/dashboard/organization-profile";
export const metadata: Metadata = { title: "Sua empresa | Configurações" };
export default function OrganizationPage() { return <OrganizationProfile />; }
