import "./globals.css";

export const metadata = {
  title: "KNK Awadh HRMS",
  description: "Staff attendance, leave and HR for KNK Awadh Salon & Academy",
  manifest: "/manifest.json",
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#4A1D4F" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
