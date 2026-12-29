import { PROJECTS as STORIES } from '../data/projects'

const shot = (name: string) => new URL(`../assets/portfolio-source/project_images/${name}`, import.meta.url).href

export interface Picture { src: string; alt: string }
export interface Project {
  id: string
  name: string
  result?: string
  blurb: string
  tools: string
  links: { text: string; href: string }[]
  /**
   * The project's video is `clips/<id>.mp4`, with its first frame in `clips/<id>.jpg`.
   * This stays true until a real recording replaces the slideshow that is there now.
   */
  placeholder: boolean
  /** What the video shows, for people who cannot see it. */
  shows: string
  pictures: Picture[]
  story: { title: string; body: string }[]
}

const story = (id: string, count: number) => STORIES.find((p) => p.id === id)?.story?.slice(0, count) ?? []

export const clip = (id: string) => ({ video: new URL(`./clips/${id}.mp4`, import.meta.url).href, poster: new URL(`./clips/${id}.jpg`, import.meta.url).href })

export const PROJECTS: Project[] = [
  {
    id: 'vera',
    name: 'Vera',
    result: 'Over 1,000 visitors in 30 days',
    blurb: 'A free physics site for my school’s physics club, with video lessons that follow the course. I planned the lessons with the head of the physics department. I held testing sessions with student testers and redesigned the site based on their feedback.',
    tools: 'Flutter, Firebase, Cloudflare',
    links: [{ text: 'Open Vera', href: 'https://veraphysics.com/about' }, { text: 'Code', href: 'https://github.com/HisMonDon/Vera' }],
    placeholder: true,
    shows: 'Vera’s lesson list, home page and a worked example',
    pictures: [
      { src: shot('vera_project_2.png'), alt: 'The five units of AP Physics 1 Work and Energy in Vera' },
      { src: shot('vera_project_1.png'), alt: 'Vera’s home page with recently watched physics videos' },
      { src: shot('vera_project_4.png'), alt: 'A Vera lesson on fluid statics, working out the buoyant force by hand' },
    ],
    story: story('vera', 4),
  },
  {
    id: 'ariadne',
    name: 'Ariadne',
    result: 'One of 10 finalists in the GPTZero track, Hack the North 2026',
    blurb: 'Give it a false claim and it follows the citations backwards to find where the claim was born and how it changed on the way to you. I built much of the recursion algorithm, and owned the frontend and backend.',
    tools: 'Python, Next.js, GPTZero',
    links: [{ text: 'Code', href: 'https://github.com/HisMonDon/htn-2026' }],
    placeholder: true,
    shows: 'Ariadne tracing a claim through a map of its sources',
    pictures: [
      { src: shot('ariadne_3.jpg'), alt: 'A map of sources in Ariadne, some accepted and some rejected' },
      { src: shot('ariadne_2.jpg'), alt: 'Ariadne tracing the hoax that Alan MacMasters invented the toaster' },
      { src: shot('ariadne_1.jpg'), alt: 'The Ariadne search page' },
    ],
    story: [],
  },
  {
    id: 'distill',
    name: 'Distill',
    result: 'First place, NGN Hacks 2026',
    blurb: 'A browser extension that learns what you look at and hides the rest of the page. It is never allowed to hide a password field or a consent banner. I owned the frontend and worked on the classification pipeline.',
    tools: 'React, MediaPipe, TensorFlow, FastAPI',
    links: [{ text: 'Devpost', href: 'https://devpost.com/software/distill-ojsuza' }, { text: 'Code', href: 'https://github.com/latechee1112/ngn-hacks-distill' }],
    placeholder: true,
    shows: 'A Wikipedia article before and after Distill',
    pictures: [
      { src: new URL('./distill-after.jpg', import.meta.url).href, alt: 'A Wikipedia article with larger text and its sidebar blurred away by Distill' },
      { src: new URL('./distill-before.jpg', import.meta.url).href, alt: 'The same article before Distill' },
    ],
    story: story('distill', 3),
  },
  {
    id: 'chaos',
    name: 'Chaos Roll',
    result: 'First place, Hack the Valley Hack Day',
    blurb: 'A survival game where an AI invents your weapons while you play. I built the core engine and combat system, and owned the frontend and backend.',
    tools: 'React, TypeScript, Gemini',
    links: [{ text: 'Devpost', href: 'https://devpost.com/software/live-forge' }, { text: 'Code', href: 'https://github.com/HisMonDon/htv_hack_day' }],
    placeholder: true,
    shows: 'A race in Chaos Roll, and how a weapon is made',
    pictures: [
      { src: shot('chaos_roll_1.png'), alt: 'Chaos Roll, a human lane on the left racing a bot lane on the right' },
      { src: shot('chaos_roll_2.png'), alt: 'How a weapon is generated, checked and corrected before it enters the game' },
    ],
    story: story('chaos-roll', 4),
  },
  {
    id: 'ball',
    name: 'Buoyancy',
    blurb: 'Just an early project featuring a ball that floats. It works out how much of itself is under water with an integral every frame. I rebuilt the engine to run the floating ball on this portfolio!',
    tools: 'C++, SFML, GLSL',
    links: [{ text: 'Code', href: 'https://github.com/HisMonDon/Buoyancy-Simulator' }],
    placeholder: true,
    shows: 'A red ball floating in water',
    pictures: [
      { src: new URL('./ball.jpg', import.meta.url).href, alt: 'A red ball floating in shaded water, with the net force printed in the corner' },
      { src: shot('buoyancy_project_2.png'), alt: 'The first version, a red circle on flat blue water' },
    ],
    story: [],
  },
  {
    id: 'pocket',
    name: 'Pocket Pilot',
    result: 'Hack Canada 2026',
    blurb: 'Take a photo of a receipt and it shows you where your money went. You can correct anything the AI read wrong before it is saved.',
    tools: 'React Native, Firebase, Gemini',
    links: [{ text: 'Devpost', href: 'https://devpost.com/software/pocketpilot-gi9m3v' }, { text: 'Code', href: 'https://github.com/justinnova0915/hack-canada-2026' }],
    placeholder: true,
    shows: 'Pocket Pilot reading a receipt and adding up a month',
    pictures: [
      { src: shot('pocketpilot1.png'), alt: 'Pocket Pilot showing the items it read from a receipt' },
      { src: shot('pocketpilot2.png'), alt: 'A month of spending in Pocket Pilot' },
    ],
    story: story('pocket-pilot', 3),
  },
]
