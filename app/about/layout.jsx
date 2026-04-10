import Footer from "@/components/Footer";

export const metadata = {
  title: "About | Hafidz",
  description:
    "Process-Focused Chemistry Professional specializing in Quality Assurance, GC-MS Analysis, and Material Science. Experienced in industrial manufacturing at PT Semen Padang. Chemistry graduate from Andalas University.",
};
export default function Layout({ children }) {
  return (
    <>
      {children}
      <Footer />
    </>
  );
}
