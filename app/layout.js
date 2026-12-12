import "./globals.css";

export const metadata = {
  title: "KNK Awadh HRMS",
  description: "Attendance, leave and HR for KNK Awadh Salon & Academy",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "KNK HRMS", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#3B2315" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Jost:wght@400;500;600&family=Pinyon+Script&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
