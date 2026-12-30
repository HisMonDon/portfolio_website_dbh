import { beach } from './beach'
import { PROJECTS, clip, type Project } from './content'
import { drop } from './drop'
import { waterline } from './lines'
import { wet } from './pictures'
import { sea } from './sea'
import { tube } from './tube'
import { tank } from './water'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const root = document.documentElement
const still = matchMedia('(prefers-reduced-motion: reduce)')

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

// The ball

const push = $('push')
const phone = matchMedia('(max-width: 820px)')
const seas = [sea($<HTMLCanvasElement>('sea')), sea($<HTMLCanvasElement>('shore'))]
let quiet = 0
let wetness = -1
const water = tank($<HTMLCanvasElement>('water'), ({ share, newtons, held, resting }) => {
  // What the ball does in the block carries on across the sea.
  const change = wetness < 0 ? 0 : share - wetness
  wetness = share
  if (Math.abs(change) > 0.004) seas[0]?.touch(phone.matches ? 0.5 : 0.99, phone.matches ? 0.62 : 0.5, change * 1.1)
  const now = performance.now()
  if (held || !resting) quiet = now
  const active = held || (now - quiet < 1200 && now > 4000)
  const text = active
    ? `${Math.round(share * 100)}% under, ${Math.abs(newtons) < 0.5 ? 'floating' : `${Math.abs(newtons).toFixed(0)} N ${newtons > 0 ? 'up' : 'down'}`}`
    : 'push the ball under'
  if (push.textContent !== text) push.textContent = text
})
push.addEventListener('click', () => water?.push())
if (!water) document.querySelector('.tank')!.setAttribute('hidden', '')

// Light and dark

const lines = [...document.querySelectorAll<HTMLCanvasElement>('.heading canvas')].map(waterline)
const pointer = drop()
const marker = tube($<HTMLCanvasElement>('tube'))
function paint() {
  const rgb = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g)!.slice(0, 3).map(Number)
  water?.theme(rgb, root.dataset.theme === 'light')
  seas.forEach((s) => s?.theme(root.dataset.theme === 'light'))
  lines.forEach((draw) => draw())
  pointer?.theme()
  marker.draw()
}
$('theme').addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'
  localStorage.setItem('theme', root.dataset.theme)
  paint()
})
paint()

// The intro. The page's head decides whether there is one, so that nothing shows before it.

if (root.dataset.intro) {
  if (seas[0]) beach($<HTMLCanvasElement>('sea'), seas[0], [...document.querySelectorAll<HTMLElement>('header > *, #about .heading, .about > *, #experience, aside > *, .theme')])
  else delete root.dataset.intro
}

// Where you are on the page

const links = [...document.querySelectorAll<HTMLAnchorElement>('#nav a')]
const sections = links.map((a) => document.querySelector<HTMLElement>(a.hash)!)
function place() {
  const end = scrollY + innerHeight >= root.scrollHeight - 4
  const at = end ? links.length - 1 : Math.max(0, sections.findLastIndex((s) => s.getBoundingClientRect().top < innerHeight * 0.4))
  links.forEach((a, i) => (i === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')))
  const a = links[at]
  if (phone.matches) {
    $('marker').style.transform = `translateX(${a.offsetLeft + a.offsetWidth / 2}px)`
    return
  }
  const middle = (link: HTMLElement) => link.offsetTop + link.offsetHeight / 2
  marker.fit(middle(links[0]), middle(links[links.length - 1]))
  marker.to(middle(a))
}
addEventListener('scroll', place, { passive: true })
addEventListener('resize', place)
document.fonts.ready.then(place)
place()

wet($('photo'), $('photo').querySelector('img')!)

// Projects

const player = $<HTMLDialogElement>('player')
const videos: HTMLVideoElement[] = []
const showing = new Set<HTMLVideoElement>()
function roll() {
  for (const v of videos) {
    if (showing.has(v) && !player.open && !still.matches) v.play().catch(() => {})
    else v.pause()
  }
}
const watch = new IntersectionObserver((entries) => {
  for (const e of entries) showing[e.isIntersecting ? 'add' : 'delete'](e.target as HTMLVideoElement)
  roll()
}, { threshold: 0.25 })
still.addEventListener('change', roll)

const outside = (p: Project) => p.links.map((l) => el('a', { href: l.href, target: '_blank', rel: 'noopener', textContent: l.text }))

function open(p: Project) {
  const { video, poster } = clip(p.id)
  const film = el('video', { src: video, poster, controls: true, loop: true, muted: p.placeholder, playsInline: true })
  film.setAttribute('aria-label', p.shows)
  $('playing').replaceChildren(
    film,
    el('div', { className: 'told' },
      el('div', {}, el('h2', { id: 'player-name', textContent: p.name }), ...(p.result ? [el('p', { className: 'result', textContent: p.result })] : [])),
      el('div', {}, el('p', { textContent: p.blurb }), el('p', { className: 'tools' }, el('span', { textContent: p.tools }), ...outside(p))),
    ),
    ...p.story.map((s) => el('div', { className: 'told' }, el('h3', { textContent: s.title }), el('p', { textContent: s.body }))),
    el('figure', {}, ...p.pictures.map((s) => el('img', { src: s.src, alt: s.alt }))),
  )
  player.showModal()
  player.scrollTop = 0
  // An open dialog sits above everything else on the page, so the drop has to go in with it.
  pointer?.into(player)
  roll()
  if (!still.matches) film.play().catch(() => {})
}
player.addEventListener('close', () => {
  $('playing').replaceChildren()
  pointer?.into(document.body)
  roll()
})
$('close').addEventListener('click', () => player.close())
player.addEventListener('click', (event) => { if (event.target === player) player.close() })

$('wall').replaceChildren(...PROJECTS.map((p) => {
  const { video, poster } = clip(p.id)
  const film = el('video', { src: video, poster, muted: true, loop: true, playsInline: true, preload: 'none' })
  const frame = el('button', { type: 'button', className: 'film' }, film)
  frame.setAttribute('aria-label', `Watch ${p.name}`)
  const details = el('button', { type: 'button', textContent: p.story.length ? 'How I built it' : 'More pictures' })
  for (const b of [frame, details]) b.addEventListener('click', () => open(p))
  wet(frame, film)
  videos.push(film)
  watch.observe(film)
  return el('div', { className: 'project' },
    frame,
    el('h3', { textContent: p.name }),
    ...(p.result ? [el('p', { className: 'result', textContent: p.result })] : []),
    el('p', { textContent: p.blurb }),
    el('p', { className: 'links' }, details, ...outside(p)),
  )
}))
