import Image from "next/image";
import Card from "./spotify/card";
import { motion } from "framer-motion";
import Me1 from "@/public/image/me1.jpg";
import Me2 from "@/public/image/me2.jpg";
import Me3 from "@/public/image/me3.jpg";
import Hr from "@/components/Hr";

function Title() {
	return (
		<div className="mt-10 flex flex-col justify-start items-center w-full pl-10 md:pl-32">
			<div className="flex justify-center items-center flex-col my-5 self-start ">
				<Hr variant="long"></Hr>
				<h1 className="text-3xl font-bold mt-3">Who Am I?</h1>
			</div>
		</div>
	);
}

export default function About() {
	return (
		<>
			<Title />
			<div className="relative mx-auto container gap-4 px-10 grid grid-cols-1 md:grid-cols-2 mb-10">
				<div className="flex justify-center items-start flex-col mb-5 ">
					<div className="images relative w-full  aspect-square">
						<div className="absolute top-28 left-10 w-[50%]  aspect-square grayscale hover:grayscale-0 transition-all ease duration-300">
							<motion.div
								initial={{ opacity: 0, scale: 0.5, x: 100 }}
								whileInView={{
									opacity: 1,
									scale: 1,
									x: 0,
								}}
								className="relative w-full h-full">
								<Image
									src={Me1}
									alt="Hafidz"
									fill
									sizes="(max-width: 768px) 80vw, 40vw"
									className="object-cover"
									placeholder="blur"
								/>
							</motion.div>
						</div>
						<div className="absolute top-16 right-28 w-[30%]  aspect-square grayscale hover:grayscale-0 transition-all ease duration-300">
							<motion.div
								initial={{
									opacity: 0,
									scale: 0.5,
									x: -100,
								}}
								whileInView={{
									opacity: 1,
									scale: 1,
									x: 0,
								}}
								transition={{ delay: 0.3 }}
								className="relative w-full h-full">
								<Image
									src={Me2}
									alt="Hafidz"
									fill
									sizes="(max-width: 768px) 60vw, 25vw"
									className="object-cover"
									placeholder="blur"
								/>
							</motion.div>
						</div>
						<div className="absolute bottom-16 right-20 w-[40%]  aspect-square grayscale hover:grayscale-0 transition-all ease duration-300">
							<motion.div
								initial={{
									opacity: 0,
									scale: 0.5,
									x: -100,
								}}
								whileInView={{
									opacity: 1,
									scale: 1,
									x: 0,
								}}
								transition={{
									delay: 0.5,
								}}
								className="relative w-full h-full">
								<Image
									src={Me3}
									alt="Hafidz"
									fill
									sizes="(max-width: 768px) 80vw, 35vw"
									className="object-cover"
									placeholder="blur"
								/>
							</motion.div>
						</div>
					</div>
				</div>
				<motion.div
					className="flex justify-center items-start flex-col mb-5 md:px-10"
					initial={{
						opacity: 0,
						x: 200,
					}}
					whileInView={{
						opacity: 1,
						x: 0,
					}}
					transition={{
						delay: 0.5,

						type: "spring",
					}}>
					<h2 className="text-2xl font-bold tracking-wider mb-3">
						Hafidz Muzakky
					</h2>
					<p className="text-gray-600 text-justify title text-lg leading-relaxed">
						I am an{" "}
						<span className="text-black font-medium">
							Alchemist{" "}
						</span>
						from{" "}
						<span className="text-black font-medium">
							Andalas University
						</span>
						, Padang, with a strong foundation in chemical process
						optimization and material characterization. My undergraduate
						thesis focused on the{" "}
						<span className="text-black font-medium">
							isolation and antibacterial analysis of essential oils
						</span>{" "}
						from Kecombrang leaves (<em>Etlingera elatior</em>), where I
						optimized hydrodistillation parameters and investigated
						molecular composition–antimicrobial efficacy relationships.
						<br />
						<br />
						During my internship at{" "}
						<span className="text-black font-medium">
							PT Semen Padang
						</span>
						, I worked in the{" "}
						<span className="text-black font-medium">
							Quality Assurance division
						</span>
						, operating advanced characterization instruments including
						Bomb Calorimeter and Alpine Air Jet Sieve, applying mass
						balance principles, and achieving an{" "}
						<span className="text-black font-medium">
							Excellent performance rating (92/100)
						</span>
						. I am also developing{" "}
						<span className="text-black font-medium">
							Android Open Source Project
						</span>
						, kernels, and recovery project for Redmi Note 12 Turbo (marble).
					</p>
					<Card />
				</motion.div>
			</div>
		</>
	);
}
