import Footer from "@/components/Footer";

export const metadata = {
  title: "Projects | Hafidz",
  description:
    "Selected projects spanning material characterization, process optimization, and industrial quality assurance. Focused on biomass-derived products and chemical consistency using advanced analytical instrumentation.",
};
export default function Layout({ children }) {
  return (
    <>
      {children}
      <Footer />
    </>
  );
}
