import "@fontsource/manrope/latin-500.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/manrope/latin-800.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./globals.css";
export const metadata = {
  icons: { icon: "/icon.svg" },
  title: "VEKTOR — Training telemetry",
  description:
    "Your body, compiled. Three-layer training intelligence for Hevy.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
