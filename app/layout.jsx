import "./globals.css";
import { Poppins, Jost } from "next/font/google";
import Navbar from "@/components/Navbar";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
config.autoAddCss = false;
import { Analytics } from "@vercel/analytics/react";
import Chat from "@/components/Chat";
import ClientTopProgressBar from "@/components/ClientTopProgressBar";

const poppins = Poppins({
	subsets: ["latin"],
	weight: ["300", "400", "500", "600", "700"],
	style: ["normal", "italic"],
	display: "swap",
	variable: "--font-poppins",
});

const jost = Jost({
	subsets: ["latin"],
	weight: ["400", "500", "600", "700"],
	display: "swap",
	variable: "--font-jost",
});

export const metadata = {
	metadataBase: new URL("https://hafidz.eu.org/"),
	title: "Hafidz Muzakky | Portfolio",

	description:
		"Hafidz Muzakky — Chemistry graduate from Andalas University, experienced in industrial Quality Assurance at PT Semen Padang. Passionate about sustainable energy materials and biomass-derived functional products.",

	author: "Hafidz Muzakky",
	siteUrl: "https://hafidz.eu.org/",
	applicationName: "Hafidz Muzakky",

	keywords: [
		"hafidz",
		"hafidz muzakky",
		"hafidz muzakky portfolio",
		"chemistry graduate",
		"universitas andalas",
		"unand",
		"semen padang",
		"quality assurance",
		"analytical chemistry",
	],

	openGraph: {
		type: "website",
		url: "https://hafidz.eu.org/",
		title: "Hafidz Muzakky | Portfolio",
		siteName: "Hafidz Muzakky | Portfolio",
		description: "Chemistry graduate with experience in industrial QA. Exploring sustainable materials and biomass research.",
		images: [
			{
				url: "/og-image-rev.png", // TODO: buat OG image baru
				alt: "Hafidz Muzakky Portfolio",
				width: 1200,
				height: 630,
			},
		],
	},
};

const jsonLd = {
	"@context": "https://schema.org",
	"@type": "Person",
	name: "Hafidz Muzakky",
	url: "https://hafidz.eu.org/",
	jobTitle: "Chemistry Graduate | Quality Assurance Specialist",
	alumniOf: {
		"@type": "CollegeOrUniversity",
		name: "Andalas University",
	},
	sameAs: [
		"https://github.com/nekoshirro",
		"https://www.linkedin.com/in/hafidz-muzakky/",
		"https://www.instagram.com/hfdz.ky/",
	],
};

export default function RootLayout({ children }) {
	return (
		<html lang="en" className={`${poppins.variable} ${jost.variable}`}>
			<body>
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
				/>
				<ClientTopProgressBar />
				<Navbar />
				{children}
				<Chat />
				<Analytics />
			</body>
		</html>
	);
}
