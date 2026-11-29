import { ContentPage, contentMetadata } from "@/components/marketing/content-page";

export const metadata = contentMetadata("help");

export default function Page() {
  return <ContentPage slug="help" />;
}
