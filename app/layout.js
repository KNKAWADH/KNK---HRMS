import "./globals.css";

export const metadata = {
  title: "KNK Awadh HRMS",
  description: "Attendance, leave and HR for KNK Awadh Salon & Academy",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "KNK HRMS", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#4A1D4F" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
