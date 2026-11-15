export type SocialPlatform =
  | 'github'
  | 'gitlab'
  | 'codeberg'
  | 'instagram'
  | 'telegram'
  | 'discord'
  | 'x'
  | 'linkedin'
  | 'email';

export type DeviceKind = 'phone' | 'tablet' | 'computer';

export type ProjectStatus = 'Active' | 'Shipped' | 'WIP' | 'Archived' | 'Deprecated';

export interface InfoChip {
  icon: string;
  srLabel: string;
  text: string;
}

export interface SocialLink {
  platform: SocialPlatform;
  label: string;
  href: string;
  external?: boolean;
}

export interface SongItem {
  id?: string;
  title: string;
  artist: string;
  durationSeconds: number;
  url: string;
  cover?: string;
  previewUrl?: string;
  position?: number;
}

export interface DeviceItem {
  id?: string;
  name: string;
  software: string;
  kind: DeviceKind;
  image?: string;
  position?: number;
}

export interface ProjectItem {
  id?: string;
  title: string;
  summary: string;
  tags: readonly string[];
  status: ProjectStatus;
  repoUrl?: string;
  liveUrl?: string;
  featured: boolean;
  position?: number;
}

export interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
  relMe?: boolean;
}

export interface EducationItem {
  institution: string;
  program: string;
  period: string;
  location: string;
  current?: boolean;
}

export interface SkillItem {
  name: string;
  detail: string;
  percent: number;
}

export interface SkillGroup {
  id: 'chemistry' | 'technical';
  title: string;
  subtitle: string;
  icon: string;
  items: readonly SkillItem[];
}

export interface SiteConfig {
  /** Wordmark shown in the top App Bar and document titles */
  wordmark: string;
  /** Default meta description */
  description: string;
  /** Domain or short label shown at the left of the footer */
  footerDomain: string;
  /** Path or URL to avatar image; leave empty/undefined to show initials */
  avatar?: string;
  /** Short initials fallback when avatar image is omitted */
  initials: string;
  /** Home page hero greeting */
  greeting: string;
  /** Short intro bio */
  bio: string;
  /** Info chips displayed under the bio (e.g., Location, Languages) */
  chips: readonly InfoChip[];
  /** Academic background / education timeline */
  education?: readonly EducationItem[];
  /** Categorized skills with progress percentages */
  skills?: readonly SkillGroup[];
  /** Social icon links under the chips */
  socials: readonly SocialLink[];
  /** GitHub username used for the 53x7 contribution heatmap */
  githubUsername: string;
  /** Number of featured tracks to preview on the home page */
  homeMusicCount: number;
  /** Playlist tracks shown on Home (preview) and /music */
  songs: readonly SongItem[];
  /** Devices shown in the 2-column grid */
  devices: readonly DeviceItem[];
  /** Number of featured projects shown on the home page */
  homeProjectsCount: number;
  /** Featured / portfolio projects */
  projects: readonly ProjectItem[];
  /** Number of recent writing posts shown on the home page */
  homePostsCount: number;
  /** Footer links */
  footerLinks: readonly FooterLink[];
}

export interface SeedBlogPost {
  slug: string;
  title: string;
  description: string;
  pubDate: string;
  draft: boolean;
  readingTime?: number;
  body: string;
}

/**
 * ============================================================================
 * PORTFOLIO CONFIGURATION & INITIAL D1 SEED DATA
 * Editable anytime via `/studio`.
 * ============================================================================
 */
export const siteConfig: SiteConfig = {
  wordmark: 'Hafidz Muzakky',
  description:
    'I am Hafidz Muzakky — a Master’s student in Chemical Engineering at NTUST and Chemistry graduate (B.Sc., Andalas University) working on analytical instrumentation, AOSP device trees (marble, joyeuse), Android GKI Linux kernels, and Alchemist LLVM Clang toolchains.',
  footerDomain: 'hafidz.is-a.dev',
  avatar: '/images/avatar.jpg',
  initials: 'HM',
  greeting: 'Hi there.',
  bio: 'I am a Master’s student in Chemical Engineering at National Taiwan University of Science and Technology (NTUST) and a Chemistry graduate (B.Sc., Andalas University) with hands-on experience in analytical instrumentation and industrial quality assurance. Outside the lab, I maintain AOSP device trees for Redmi Note 12 Turbo (marble) and Redmi Note 9 Pro (joyeuse), work on Android GKI Linux kernels, and build custom Alchemist LLVM Clang toolchains.',
  chips: [
    {
      icon: 'location_on',
      srLabel: 'Location',
      text: 'Padang, Indonesia',
    },
    {
      icon: 'location_on',
      srLabel: 'Location',
      text: 'Taipei, Taiwan',
    },
    {
      icon: 'translate',
      srLabel: 'Languages',
      text: 'English, Indonesian, Japanese',
    },
  ],
  education: [
    {
      institution: 'National Taiwan University of Science and Technology (NTUST)',
      program: 'Master · Chemical Engineering · Taiwan',
      period: '2026 – Present',
      location: 'Taipei, Taiwan',
      current: true,
    },
    {
      institution: 'Andalas University',
      program: 'Bachelor · Chemistry · Indonesia',
      period: '2020 – 2024',
      location: 'Padang, Indonesia',
      current: false,
    },
  ],
  /* Skills section temporarily disabled (revert commit or uncomment to restore):
  skills: [
    {
      id: 'chemistry',
      title: 'Chemistry & Analytical Lab',
      subtitle: 'Natural product extraction, chromatography & QA',
      icon: 'science',
      items: [
        {
          name: 'Hydrodistillation & Essential Oil Isolation',
          detail: 'Clevenger extraction, yield optimization & physicochemical profiling (Etlingera elatior)',
          percent: 95,
        },
        {
          name: 'GC-MS & Instrumental Chromatography',
          detail: 'Mass spectral fragmentation elucidation, NIST/WILEY matching, HPLC & UV-Vis',
          percent: 92,
        },
        {
          name: 'Microbiological & Antibacterial Bioassays',
          detail: 'Disc-diffusion inhibition assays (S. aureus, E. coli), sterile culture & control validation',
          percent: 90,
        },
        {
          name: 'Industrial Quality Assurance & Wet Chemistry',
          detail: 'Gravimetric & titrimetric analysis, raw material QC, pycnometry & refractive index',
          percent: 88,
        },
      ],
    },
    {
      id: 'technical',
      title: 'Systems & Compiler Engineering',
      subtitle: 'AOSP custom ROMs, GKI Linux kernels & LLVM toolchains',
      icon: 'terminal',
      items: [
        {
          name: 'AOSP & Custom ROM Architecture',
          detail: 'Shinkai Project (PixelOS / Android 17), marble & joyeuse device trees, HALs & sepolicy',
          percent: 94,
        },
        {
          name: 'Linux, Shell & Build Automation',
          detail: 'Arch Linux (Caelestia Shell · Hyprland · Wayland), Bash/POSIX, Python CI/CD & C/C++',
          percent: 92,
        },
        {
          name: 'Android GKI Linux Kernel Engineering',
          detail: 'Linux 5.10 / GKI 2.0 kernel configuration, per-app thermal profiles & driver integration',
          percent: 90,
        },
        {
          name: 'LLVM / Clang Compiler Toolchains',
          detail: 'Alchemist LLVM (Clang 21–24), automated tc-build pipelines, LTO, PGO, Polly & MLGO',
          percent: 89,
        },
      ],
    },
  ],
  */
  socials: [
    {
      platform: 'github',
      label: 'GitHub',
      href: 'https://github.com/nekoshirro',
      external: true,
    },
    {
      platform: 'codeberg',
      label: 'Codeberg',
      href: 'https://codeberg.org/nekoshirro',
      external: true,
    },
    {
      platform: 'linkedin',
      label: 'LinkedIn',
      href: 'https://id.linkedin.com/in/hafidz-muzakky',
      external: true,
    },
    {
      platform: 'instagram',
      label: 'Instagram',
      href: 'https://www.instagram.com/hfdz.ky/',
      external: true,
    },
    {
      platform: 'telegram',
      label: 'Telegram',
      href: 'https://t.me/nekoshirro',
      external: true,
    },
    {
      platform: 'discord',
      label: 'Discord (@nekoshirro)',
      href: 'https://discord.com/users/nekoshirro',
      external: true,
    },
    {
      platform: 'email',
      label: 'Email',
      href: 'mailto:ais.muzakky@gmail.com',
      external: false,
    },
  ],
  githubUsername: 'nekoshirro',
  homeMusicCount: 1,
  songs: [
    {
      id: 'song-kiseki-miraie',
      title: 'Kiseki -Miraie-',
      artist: 'whiteeeen',
      durationSeconds: 271,
      url: 'https://music.youtube.com/watch?v=avJItIWEUGg',
      cover: '/images/songs/kiseki-miraie.jpg',
      previewUrl: '/audio/songs/kiseki-miraie.m4a',
      position: 0,
    },
    {
      id: 'song-its-okay',
      title: 'its okay, you can rest now.',
      artist: 'Raiun',
      durationSeconds: 95,
      url: 'https://music.youtube.com/watch?v=_8y3xjuA3Ng',
      cover: '/images/songs/its-okay-you-can-rest-now.jpg',
      previewUrl: '/audio/songs/its-okay-you-can-rest-now.m4a',
      position: 1,
    },
    {
      id: 'song-ao-to-natsu',
      title: 'Ao To Natsu',
      artist: 'Mrs. GREEN APPLE',
      durationSeconds: 271,
      url: 'https://music.youtube.com/watch?v=-QxMzUEJH4Q',
      cover: '/images/songs/ao-to-natsu.jpg',
      previewUrl: '/audio/songs/ao-to-natsu.m4a',
      position: 2,
    },
    {
      id: 'song-lilac',
      title: 'Lilac',
      artist: 'Mrs. GREEN APPLE',
      durationSeconds: 288,
      url: 'https://music.youtube.com/watch?v=DO_aopUeFnw',
      cover: '/images/songs/lilac.jpg',
      previewUrl: '/audio/songs/lilac.m4a',
      position: 3,
    },
    {
      id: 'song-tattoo',
      title: 'TATTOO',
      artist: 'OFFICIAL HIGE DANDISM',
      durationSeconds: 288,
      url: 'https://music.youtube.com/watch?v=SvtSWhyw7vs',
      cover: '/images/songs/tattoo.jpg',
      previewUrl: '/audio/songs/tattoo.m4a',
      position: 4,
    },
    {
      id: 'song-umikaze',
      title: '海風',
      artist: 'Maica_n',
      durationSeconds: 275,
      url: 'https://music.youtube.com/watch?v=TPtDSoNWfAI',
      cover: '/images/songs/umikaze.jpg',
      previewUrl: '/audio/songs/umikaze.m4a',
      position: 5,
    },
    {
      id: 'song-romeo',
      title: 'Romeo',
      artist: 'LIP×LIP',
      durationSeconds: 317,
      url: 'https://music.youtube.com/watch?v=w7xL_KKwmGE',
      cover: '/images/songs/romeo.jpg',
      previewUrl: '/audio/songs/romeo.m4a',
      position: 6,
    },
    {
      id: 'song-seventeens-song',
      title: "Seventeen's Song",
      artist: 'Yuika',
      durationSeconds: 310,
      url: 'https://music.youtube.com/watch?v=9C178An_B_I',
      cover: '/images/songs/seventeens-song.jpg',
      previewUrl: '/audio/songs/seventeens-song.m4a',
      position: 7,
    },
    {
      id: 'song-grand-escape',
      title: 'Grand Escape (feat. Toko Miura)',
      artist: 'RADWIMPS · Toko Miura',
      durationSeconds: 339,
      url: 'https://music.youtube.com/watch?v=saDmN2f3HI0',
      cover: '/images/songs/grand-escape.jpg',
      previewUrl: '/audio/songs/grand-escape.m4a',
      position: 8,
    },
  ],
  devices: [
    {
      id: 'device-marble',
      name: 'Redmi Note 12 Turbo',
      software: 'Shinkai Project · marble',
      kind: 'phone',
      image: '/images/devices/marble.png',
      position: 0,
    },
    {
      id: 'device-joyeuse',
      name: 'Redmi Note 9 Pro',
      software: 'PixelOS · joyeuse · Deprecated',
      kind: 'phone',
      image: '/images/devices/joyeuse.png',
      position: 1,
    },
    {
      id: 'device-ideapad',
      name: 'Lenovo IdeaPad Gaming 3 15ACH6',
      software: 'Arch Linux · Windows',
      kind: 'computer',
      image: '/images/devices/ideapad-gaming-3.png',
      position: 2,
    },
    {
      id: 'device-caelestia',
      name: 'Arch Linux',
      software: 'Caelestia Shell · Hyprland · Wayland',
      kind: 'computer',
      image: '/images/devices/arch-linux.svg',
      position: 3,
    },
  ],
  homeProjectsCount: 4,
  projects: [
    {
      id: 'project-kecombrang-thesis',
      title: 'Analysis of Essential Oil from Kecombrang Leaves (Etlingera elatior) & Antibacterial Activity',
      summary:
        'Undergraduate Chemistry thesis at Andalas University isolating essential oil from 6 kg of fresh Etlingera elatior leaves via Clevenger hydrodistillation (8 mL yield, 0.9072 g/mL density, 0.12096% w/w), profiling 40 compounds via GC-MS at BRIN dominated by β-Ocimene (19.79%), β-Pinene (19.07%), and trans-β-Farnesene (13.15%), and demonstrating strong disc-diffusion antibacterial inhibition against Staphylococcus aureus (11.97 mm) and Escherichia coli (11.19 mm).',
      tags: ['Chemistry', 'Hydrodistillation', 'GC-MS', 'Antibacterial', 'Etlingera elatior'],
      status: 'Shipped',
      liveUrl: '/blog/kecombrang-leaf-essential-oil-gcms-antibacterial',
      featured: true,
      position: 0,
    },
    {
      id: 'project-alchemist-llvm',
      title: 'Alchemist LLVM & Toolchain',
      summary:
        'Modular LLVM/Clang compiler infrastructure spanning clang-21 through clang-24 (synced up to LLVM v24.0.0-rc1 and AOSP Clang r614150), paired with automated tc-build scripts, MLGO support, and CI reporting for Android kernels.',
      tags: ['LLVM', 'Clang 24', 'Python', 'Shell', 'Toolchain'],
      status: 'Active',
      repoUrl: 'https://github.com/nekoshirro/Alchemist-LLVM',
      liveUrl: 'https://github.com/nekoshirro/Alchemist-Toolchain',
      featured: true,
      position: 1,
    },
    {
      id: 'project-shinkai-aosp',
      title: 'Shinkai Project AOSP',
      summary:
        'Custom ROM distribution based on PixelOS AOSP (heptakaideka / Android 17), delivering a pure Pixel experience enhanced with GameSpace sidebar integration, ShinkaiWalls, AppLocker, Sandbox, and hardware-backed attestation tooling.',
      tags: ['AOSP', 'PixelOS', 'Android 17', 'Kotlin', 'Java'],
      status: 'Active',
      repoUrl: 'https://github.com/ShinkaiProject/shinkai_manifest',
      featured: true,
      position: 2,
    },
    {
      id: 'project-marble-shinkai17',
      title: 'Redmi Note 12 Turbo Device Tree (marble)',
      summary:
        'Maintained shinkai-17 device configuration for Xiaomi Redmi Note 12 Turbo / POCO F5 (SM7475), featuring Material 3 Expressive per-app thermal UI, XiaomiParts sepolicy migration, Battery Charge Boost fixes, and display sensor state integration.',
      tags: ['Android', 'Device Tree', 'marble', 'C++', 'GKI'],
      status: 'Active',
      repoUrl: 'https://github.com/nekoshirro/platform_device_xiaomi_marble/tree/shinkai-17',
      liveUrl: 'https://github.com/nekoshirro/platform_kernel_xiaomi_marble',
      featured: true,
      position: 3,
    },
    {
      id: 'project-joyeuse-deprecated',
      title: 'Redmi Note 9 Pro Device Tree (joyeuse)',
      summary:
        'Legacy AOSP device tree and SM7125 bring-up repository for Redmi Note 9 Pro (joyeuse), covering standalone joyeuse migration, Evolution-X 11.5 initialization, and Android 16 QPR1 VINTF fixes before retirement.',
      tags: ['Android', 'Device Tree', 'joyeuse', 'SM7125'],
      status: 'Deprecated',
      repoUrl: 'https://github.com/nekoshirro/device_xiaomi_joyeuse',
      featured: false,
      position: 4,
    },
  ],
  homePostsCount: 4,
  footerLinks: [
    {
      label: 'GitHub',
      href: 'https://github.com/nekoshirro',
      external: true,
      relMe: true,
    },
    {
      label: 'LinkedIn',
      href: 'https://id.linkedin.com/in/hafidz-muzakky',
      external: true,
      relMe: true,
    },
    {
      label: 'Email',
      href: 'mailto:ais.muzakky@gmail.com',
      external: false,
    },
  ],
};

export const seedBlogPosts: readonly SeedBlogPost[] = [
  {
    slug: 'shinkai-project-pixelos-aosp',
    title: 'Shinkai Project: Pure PixelOS AOSP with Hardware-Backed Attestation',
    description:
      'Building a clean PixelOS-based Android 17 ROM with Play Integrity Fix, TrickyStore, and Duck RKP so devices can authenticate with their own keys.',
    pubDate: '2026-11-15',
    draft: false,
    body: `**Shinkai Project** started with a straightforward goal: deliver a clean, responsive, pure Pixel experience built on top of **PixelOS AOSP** without turning the system into a bloated kitchen sink of mismatched tweaks.

On the \`heptakaideka\` (Android 17) branch, our manifest tracks upstream PixelOS repositories alongside focused in-house additions such as **GameSpace** with sidebar integration, **ShinkaiWalls**, native **AppLocker**, **Sandbox**, and Material 3 Expressive refinements across SystemUI and Settings.

## Keeping banking apps working reliably

Running a custom ROM should not lock you out of daily essentials like mobile banking, transit wallets, or government apps. Rather than relying solely on fragile fingerprint spoofing that breaks every few weeks, Shinkai Project approaches Play Integrity through a layered attestation stack:

- **Play Integrity Fix**: Keeps baseline device certification properties and GMS props aligned so standard Play Integrity verdicts resolve cleanly.
- **TrickyStore integration**: Intercepts key attestation flows at the Keymaster/KeyMint layer, allowing valid certificate chains to be presented cleanly without compromising system stability.
- **Duck RKP (Remote Key Provisioning)**: Bridges RKP challenges so supported devices can rely on their own device-specific keys rather than fighting hardcoded global spoofs.

## Focused polish over feature sprawl

Every addition in \`ShinkaiProject\` is scoped to solve a real daily-driver pain point—whether that is keeping screen recordings decodable on-device, tuning manual sunlight HBM against ambient lux, or refining per-app volume and thermal profiles in Material 3 Expressive style.

You can browse the full manifest and component repositories on [GitHub](https://github.com/ShinkaiProject/shinkai_manifest).`,
  },
  {
    slug: 'alchemist-llvm-and-toolchain',
    title: 'Alchemist LLVM and Toolchain: Building Clang 24 for Android Kernels',
    description:
      'Tracking upstream LLVM main on clang-24 alongside AOSP Clang syncs and automated tc-build pipelines in Alchemist-Toolchain.',
    pubDate: '2026-11-05',
    draft: false,
    body: `Kernel compilation on modern Android GKI targets moves fast. **Alchemist LLVM** and **Alchemist-Toolchain** exist so Android kernel and ROM builders can test bleeding-edge LLVM optimizations without waiting months for downstream prebuilts.

## From AOSP Clang syncs to Clang 24

The \`Alchemist-LLVM\` repository maintains versioned branches from \`clang-21\` through the latest **\`clang-24\`** branch:

- **\`clang-24\`**: Synced directly with upstream Google LLVM \`main\` (\`v24.0.0-rc1\`), bringing the latest VPlan, MLIR, and DAGCombiner fixes to kernel testing.
- **\`clang-23\` & \`clang-21\`**: Track upstream Google AOSP Clang milestones (\`r614150\` for v23.0.1 and \`r574158\` for v21.0.0) for predictable production builds.

## Automated builds in Alchemist-Toolchain

Compiler source alone is only half the story. \`Alchemist-Toolchain\` builds on \`ClangBuiltLinux/tc-build\` with \`build-llvm.py\`, \`build-binutils.py\`, and our wrapper \`build-tc.sh\`:

\`\`\`bash
# Build LLVM Clang with MLGO enabled and automated Telegram reporting
ENABLE_MLGO=1 ./build-tc.sh 24
\`\`\`

Recent updates hardened script integrity and retry logic, fixed absolute path handling for \`sanitize_aot_header\` in MLGO TensorFlow CMake builds, and stripped unnecessary LLVM docs and test suites so kernel toolchains compile faster and cleaner.

Explore both repositories at [Alchemist-LLVM](https://github.com/nekoshirro/Alchemist-LLVM) and [Alchemist-Toolchain](https://github.com/nekoshirro/Alchemist-Toolchain).`,
  },
  {
    slug: 'redmi-note-9-pro-joyeuse-2025',
    title: 'Farewell to Redmi Note 9 Pro (joyeuse): Notes from the Final 2025 Commits',
    description:
      'Looking back at the final December 2025 device-tree migration, VINTF fixes, and Evolution-X 11.5 bring-up before retiring joyeuse.',
    pubDate: '2025-12-12',
    draft: false,
    body: `The **Redmi Note 9 Pro (\`joyeuse\`)**, powered by Qualcomm Snapdragon 720G (\`SM7125\`), was one of the longest-running devices in my Android bring-up journey—from early Android 12 and OrangeFox/TWRP FBE trees all the way through late-2025 Android 16 QPR1 experiments.

## What happened in the final 2025 stretch

Looking at the final commits in \`device_xiaomi_joyeuse\` from November and December 2025 tells the story of that last push:

1. **Separating from unified \`miatoll\` (\`evox-q1\`, Dec 3, 2025)**: In \`[MIGRATE] joyeuse: remove all miatoll device and build spesific joyeuse device tree\`, the tree was decoupled from shared \`miatoll\` multi-device baggage to target \`joyeuse\` cleanly on its own.
2. **Evolution-X 11.5 & VINTF cleanup (Dec 6–7, 2025)**: After squashing the Evolution-X 11.5 bring-up and restoring optional \`MiuiCamera\` inheritance, \`joyeuse: fix definition error for VINTF matrix\` resolved manifest compatibility issues alongside Android 16 QPR1 \`uclamp\` and task profile updates on \`16-los\`.
3. **The final commit (\`bka\`, Dec 12, 2025)**: The last commit—\`joyeuse: Re-init joyeuse\`—closed out the 2025 tree cycle right after \`MiuiCam\` re-integration.

## Moving forward

While \`joyeuse\` is now officially **deprecated** as my active development focus shifts to **Redmi Note 12 Turbo (\`marble\`)** on Android 17 and GKI kernels, every debugging session on SM7125 shaped how I structure clean, maintainable device trees today.

The archived tree remains available for reference on [GitHub](https://github.com/nekoshirro/device_xiaomi_joyeuse).`,
  },
  {
    slug: 'kecombrang-leaf-essential-oil-gcms-antibacterial',
    title: 'GC-MS Profiling and Antibacterial Activity of Kecombrang Leaf Essential Oil (Etlingera elatior)',
    description:
      'Undergraduate Chemistry thesis at Andalas University isolating essential oil from 6 kg of Etlingera elatior leaves via hydrodistillation, identifying 40 compounds by GC-MS (β-Ocimene 19.79%, β-Pinene 19.07%, trans-β-Farnesene 13.15%), and evaluating disc-diffusion antibacterial inhibition.',
    pubDate: '2024-08-20',
    draft: false,
    body: `*Kecombrang* (**Etlingera elatior (Jack) R.M.Sm**), a tall aromatic plant in the *Zingiberaceae* family known locally in West Sumatra as *sambuang*, is widely used in traditional Indonesian cuisine and folk medicine. While flower and rhizome extracts had been studied extensively, the volatile essential oil fraction of its leaves and its direct antibacterial spectrum remained underexplored.

For my undergraduate Chemistry thesis at **Andalas University** (defended August 20, 2024, supervised by **Prof. Dr. Mai Efdi, M.Si** and **Dr. Tia Okselni**), I isolated the essential oil of *Etlingera elatior* leaves by hydrodistillation, characterized its chemical constituents via **Gas Chromatography–Mass Spectrometry (GC-MS)** at the National Research and Innovation Agency (**BRIN**), and tested its antibacterial efficacy against four pathogenic bacterial strains.

## Sample preparation and Clevenger hydrodistillation

A total of **6 kg** of fresh red *Etlingera elatior* leaves were harvested from Ampang, Padang, West Sumatra, and taxonomically verified at the **Andalas University Herbarium (ANDA)** (Certificate No. \`793/K-ID/ANDA/XI/2023\`).

Hydrodistillation was carried out across 30 runs using a Clevenger apparatus (\`200 g\` of finely cut leaves in \`2000 mL\` of distilled water per batch at \`90–100 °C\` for \`±5 hours\` until no further oil condensed). After drying the distillate over anhydrous sodium sulfate to remove residual water, the isolation yielded:

- **Total volume**: \`8 mL\` of pale-yellow, fragrant essential oil
- **Measured density**: \`0.9072 g/mL\` (\`4.082 g\` measured in \`4.5 mL\`)
- **Overall yield (*rendemen*)**: \`0.12096% (w/w)\`

## GC-MS chemical characterization

GC-MS profiling was performed at BRIN on an **Agilent GC-MS QP-2010 (7890A/5975C)** equipped with an **HP-5MS 5% Phenyl Methyl Silox** capillary column (\`30 m × 250 µm × 0.25 µm\`), using Ultra High Purity (UHP) helium carrier gas (\`1.2 mL/min\` column flow, \`0.8 atm\`, neat \`0.1 µL\` injection at \`200:1\` split ratio, injector/detector at \`250–280 °C\`, electron ionization at \`70 eV\`, scan range \`45–500 AMU\`). Column temperature was held at \`80 °C\` for 1 minute, ramped to \`100 °C\` at \`2 °C/min\`, then to \`140 °C\` at \`3 °C/min\`, and finally to \`170 °C\` at \`4 °C/min\`.

Matching retention times, base peaks, and mass fragmentation patterns against the **NIST14** library resolved **40 distinct chromatogram peaks** (100% total peak area), distributed across:

- **Monoterpenes**: 16 compounds
- **Sesquiterpenes**: 12 compounds
- **Other volatile compounds**: 12 compounds

Three major terpenoid constituents accounted for more than half of the total essential oil composition:

| Peak | Retention Time (min) | Compound | Class | Formula | Area (%) | Similarity Index (%) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 3 | 7.540 | **β-Ocimene** | Monoterpene | C10H16 | **19.79%** | 93% |
| 5 | 8.820 | **β-Pinene** | Monoterpene | C10H16 | **19.07%** | 94% |
| 26 | 24.650 | **trans-β-Farnesene** | Sesquiterpene | C15H24 | **13.15%** | 92% |

Notable secondary constituents included *2,5-dimethyl-3-methylene-1,5-hexadiene* (\`6.35%\`), *2-Hydroxycineole* (\`3.96%\`), *α-Dodecene* (\`3.22%\`), *(E)-2,7-dimethyl-3-octen-5-yne* (\`3.01%\`), *n-Decyl Acetate* (\`2.52%\`), *α-Terpineol* (\`2.40%\`), *3-Pinanone* (\`2.01%\`), *1-Dodecanal* (\`1.90%\`), *Citrol* (\`1.88%\`), and *Geraniol* (\`1.02%\`).

## Antibacterial activity via disc diffusion

Antibacterial testing was conducted in triplicate at the Biochemistry Laboratory, Department of Chemistry, Andalas University, using the **disc diffusion method** on **Mueller-Hinton Agar (MHA)** against two Gram-positive bacteria (*Staphylococcus aureus* and *Bacillus cereus*) and two Gram-negative bacteria (*Escherichia coli* and *Salmonella typhi*) standardized to \`0.5 McFarland\`.

Paper discs (\`5 mm\` diameter) were impregnated with neat essential oil, alongside **tetracycline (\`1000 mg/L\`)** as positive control 1, **chloramphenicol (\`1000 mg/L\`)** as positive control 2, and **DMSO + sterile distilled water** as the negative control, then incubated at \`37 °C\` for 24 hours:

| Sample | *Escherichia coli* (mm) | *Staphylococcus aureus* (mm) | *Bacillus cereus* (mm) | *Salmonella typhi* (mm) |
| :--- | :--- | :--- | :--- | :--- |
| **Kecombrang Leaf Essential Oil** | **11.19** | **11.97** | **1.44** | **0.99** |
| Tetracycline (1000 mg/L) | 0.00 | 29.30 | 1.03 | 0.83 |
| Chloramphenicol (1000 mg/L) | 21.29 | 26.84 | 1.14 | 2.16 |
| Negative Control (DMSO) | 0.00 | 0.00 | 0.00 | 0.00 |

## Key takeaways

Following the **Davis and Stout (1971)** classification criteria (\`≤ 5 mm\` weak, \`5–10 mm\` moderate, \`10–20 mm\` strong, \`≥ 20 mm\` very strong):

1. **Strong inhibition against *S. aureus* (\`11.97 mm\`) and *E. coli* (\`11.19 mm\`)**: The high concentration of lipophilic monoterpene and sesquiterpene hydrocarbons—particularly **β-Ocimene**, **β-Pinene**, and **trans-β-Farnesene**—disrupts bacterial phospholipid cell membranes and peptidoglycan integrity across both Gram-positive and tetracycline-resistant Gram-negative *E. coli* strains.
2. **Activity against *B. cereus* (\`1.44 mm\`) and *S. typhi* (\`0.99 mm\`)**: Although categorized as weak (\`≤ 5 mm\`), the essential oil produced a larger inhibition zone against *B. cereus* than both standard antibiotics at \`1000 mg/L\` (tetracycline \`1.03 mm\`, chloramphenicol \`1.14 mm\`).`,
  },
];
