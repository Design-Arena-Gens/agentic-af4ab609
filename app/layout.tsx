export const metadata = {
  title: "Monocular Camera Dashboard",
  description: "Robot dog monocular camera viewer"
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif",
          backgroundColor: "#0b0f14",
          color: "#e6edf3"
        }}
      >
        {children}
      </body>
    </html>
  );
}

