const venueCenter = { lng: 135.92649877969998, lat: 35.273460781137 }

const events = [{
  id: 'kokoroodoru-2026',
  title: '心踊る街 2026',
  date: '2026-10-11',
  region: '滋賀県 高島市',
  venue: 'ガリバー青少年旅行村',
  position: venueCenter,
  albums: [
    { title: '準備の様子', dates: '2026.10.08 — 10.10', count: 6 },
    { title: '本番の様子', dates: '2026.10.11', count: 6 },
  ],
}]

// assets/japan.svg の投影式。南西諸島・小笠原諸島には地図と同じ挿入図の変換を適用。
function project({ lng, lat }) {
  if (lat < 29.3 && lng < 134) return [(lng - 122) * 23 + 4, (29.3 - lat) * 26 + 505]
  if (lat < 29.3) return [(lng - 136) * 16 + 18, (29.3 - lat) * 23 + 672]
  return [(lng - 124) * 42, (46 - lat) * 50]
}

const atlas = document.querySelector('.atlas')
const gallery = document.querySelector('#gallery')
const locations = document.querySelector('#locations')
const land = document.querySelector('.land')
const viewer = document.querySelector('#viewer')
const media = document.querySelector('#media')
const placeholder = document.querySelector('#placeholder').content.firstElementChild
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const homeTitle = document.title
let lastPin
let navigating = false

function formatDate(date) {
  const weekday = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(date).getUTCDay()]
  return date.replaceAll('-', '.') + '  ' + weekday
}

function addLocation(event) {
  const node = document.querySelector('#location').content.firstElementChild.cloneNode(true)
  const [x, y] = project(event.position)
  node.style.left = x / 10 + '%'
  node.style.top = y / 8.4 + '%'
  node.querySelector('.region span').textContent = event.region
  node.querySelector('strong').textContent = event.title
  const date = node.querySelector('time')
  date.dateTime = event.date
  date.textContent = formatDate(event.date)
  for (const link of node.querySelectorAll('a')) {
    link.href = '#' + event.id
    link.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      if (navigating) return
      lastPin = link
      history.pushState(null, '', '#' + event.id)
      openGallery(event, true)
    })
  }
  node.querySelector('.pin').setAttribute('aria-label', event.region + '・' + event.title + 'の写真を見る')
  locations.append(node)
}

function albumSection({ title, dates, count }) {
  const section = document.createElement('section')
  section.className = 'album'
  section.innerHTML = `
    <div class="album-heading">
      <h2>${title}</h2><span>${dates}</span><span>${count}枚</span>
    </div>
    <div class="photos"></div>`
  const photos = section.querySelector('.photos')
  for (let i = 0; i < count; i++) {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-label', `${title}の写真 ${i + 1} を拡大`)
    button.setAttribute('aria-haspopup', 'dialog')
    button.append(placeholder.cloneNode(true))
    button.addEventListener('click', () => {
      currentAlbum = photos
      document.querySelector('#viewer-title').textContent = title
      showPhoto(i)
      viewer.showModal()
    })
    photos.append(button)
  }
  return section
}

let currentAlbum
let currentIndex
function showPhoto(index) {
  const photos = currentAlbum.children
  currentIndex = (index + photos.length) % photos.length
  const photo = photos[currentIndex].firstElementChild
  const enlarged = photo.cloneNode(true)
  enlarged.style.backgroundColor = getComputedStyle(photo).backgroundColor
  media.replaceChildren(enlarged)
  document.querySelector('#position').textContent = `${currentIndex + 1} / ${photos.length}`
}

document.querySelector('#close').addEventListener('click', () => viewer.close())
document.querySelector('#previous').addEventListener('click', () => showPhoto(currentIndex - 1))
document.querySelector('#next').addEventListener('click', () => showPhoto(currentIndex + 1))
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showPhoto(currentIndex - 1)
  if (event.key === 'ArrowRight') showPhoto(currentIndex + 1)
})
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close()
})

function fillGallery(event) {
  document.querySelector('#event-title').textContent = event.title
  const date = document.querySelector('#event-date')
  date.dateTime = event.date
  date.textContent = formatDate(event.date)
  document.querySelector('#region').textContent = event.region
  document.querySelector('#venue-name').textContent = event.venue
  document.querySelector('#albums').replaceChildren(...event.albums.map(albumSection))
  gallery.querySelector('details').open = false
}

function topOfPage() {
  window.scrollTo({ top: 0, behavior: 'instant' })
}

async function openGallery(event, animate) {
  navigating = true
  fillGallery(event)
  const zoom = animate && !reducedMotion.matches
  if (zoom) {
    const [x, y] = project(event.position)
    const box = land.getBoundingClientRect()
    const dx = innerWidth / 2 - (box.left + box.width * x / 1000)
    const dy = innerHeight / 2 - (box.top + box.height * y / 840)
    atlas.classList.add('zooming')
    land.style.transformOrigin = x / 10 + '% ' + y / 8.4 + '%'
    const motion = { duration: 950, easing: 'cubic-bezier(.55,.02,.26,1)', fill: 'forwards' }
    land.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(8)` }], motion)
    for (const layer of atlas.querySelectorAll('.intro, .camp, .compass, #locations')) {
      layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' })
    }
    const fade = atlas.animate([{ opacity: 1, offset: .66 }, { opacity: 0 }], { duration: 950, fill: 'forwards' })
    await fade.finished.catch(() => {})
    if (location.hash !== '#' + event.id) return
  }
  atlas.hidden = true
  gallery.hidden = false
  document.title = event.title + '｜EVENT GALLERY'
  topOfPage()
  if (zoom) gallery.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320 })
  if (animate) document.querySelector('#event-title').focus({ preventScroll: true })
  navigating = false
}

function showHome() {
  if (viewer.open) viewer.close()
  atlas.getAnimations({ subtree: true }).forEach(animation => animation.cancel())
  atlas.classList.remove('zooming')
  navigating = false
  gallery.hidden = true
  atlas.hidden = false
  document.title = homeTitle
  topOfPage()
  const target = lastPin || document.querySelector('#gallery-title')
  target.focus({ preventScroll: true })
}

document.querySelectorAll('a[href="#home"]').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault()
    if (location.hash) history.pushState(null, '', location.pathname + location.search)
    showHome()
  })
})

function restorePage() {
  const event = events.find(item => '#' + item.id === location.hash)
  if (event) openGallery(event, false)
  else showHome()
}

events.forEach(addLocation)
history.scrollRestoration = 'manual'
window.addEventListener('popstate', restorePage)
if (location.hash) restorePage()
