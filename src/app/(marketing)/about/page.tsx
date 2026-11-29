import { ContentPage, contentMetadata } from "@/components/marketing/content-page";

export const metadata = contentMetadata("about");

export default function Page() {
  return <ContentPage slug="about" />;
}
