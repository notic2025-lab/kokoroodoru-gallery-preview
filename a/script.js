// 開催地の現地日付で判定する。開始日・終了日はともに対象に含む。
const schedule = [
  { id: 'setup', label: '準備', icon: 'tent', start: '2026-10-08', end: '2026-10-10' },
  { id: 'event', label: '本番', icon: 'music', start: '2026-10-11', end: '2026-10-11' },
  { id: 'cleanup', label: '片付け', icon: 'box', start: '2026-10-12', end: '2026-10-12' },
]

// 仮の撮影日時（日本時間）。カテゴリはデータに含めない。
const mockTimes = {
  '2026-10-08': ['10:15', '14:20'],
  '2026-10-09': ['09:35', '12:45', '15:30'],
  '2026-10-10': ['10:30', '13:15', '17:50'],
  '2026-10-11': ['09:00', '09:45', '10:30', '11:15', '12:00', '12:30',
                 '13:10', '14:35', '15:00', '16:50', '18:20', '19:15'],
  '2026-10-12': ['09:10', '11:20', '13:40', '15:30'],
}

const photos = Object.entries(mockTimes)
  .flatMap(([day, times]) => times.map(time => day + 'T' + time + ':00+09:00'))
  .map((takenAt, index) => {
    const day = takenAt.slice(0, 10)
    const category = schedule.find(item => item.start <= day && day <= item.end)
    return { takenAt, category, number: String(index + 1).padStart(3, '0') }
  })

const groups = schedule.map(category => ({
  ...category,
  photos: photos.filter(photo => photo.category === category),
}))
const all = { id: 'all', label: 'すべて', photos: groups.flatMap(group => group.photos) }
let visiblePhotos = all.photos
let currentIndex = 0

const filters = document.querySelector('#filters')
const gallery = document.querySelector('#gallery')
const photoTemplate = document.querySelector('#photo')
const viewer = document.querySelector('#viewer')
const preview = document.querySelector('#preview')
const taken = document.querySelector('#taken')
const saveCurrent = document.querySelector('#save-current')

function displayDate(day) {
  return day.replaceAll('-', '.')
}

function dateRange(start, end) {
  const first = displayDate(start)
  if (start === end) return first
  const last = displayDate(end)
  return first + ' — ' + (first.slice(0, 4) === last.slice(0, 4) ? last.slice(5) : last)
}

// 一覧・拡大に同じ仮のJPEGを使う。画像ファイルや外部サービスは不要。
const canvas = document.createElement('canvas')
canvas.width = 1440
canvas.height = 960
const ctx = canvas.getContext('2d')
function placeholder(number) {
  const grays = [220, 206, 226, 213, 201, 223, 211, 229]
  const gray = grays[(Number(number) - 1) % grays.length]
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
  gradient.addColorStop(0, `rgb(${gray + 5} ${gray + 5} ${gray + 2})`)
  gradient.addColorStop(1, `rgb(${gray - 8} ${gray - 8} ${gray - 11})`)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.strokeStyle = 'rgba(255,255,255,.85)'
  ctx.lineWidth = 10
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.roundRect(632, 410, 176, 140, 18)
  ctx.moveTo(632, 520)
  ctx.lineTo(683, 469)
  ctx.lineTo(738, 524)
  ctx.moveTo(717, 503)
  ctx.lineTo(756, 464)
  ctx.lineTo(808, 516)
  ctx.stroke()
  ctx.fillStyle = ctx.strokeStyle
  ctx.beginPath()
  ctx.arc(721, 447, 13, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#4b504d'
  ctx.font = '500 72px sans-serif'
  ctx.fillText('No. ' + number, 80, 835)
  return canvas.toDataURL('image/jpeg', 0.92)
}

function showDownloadNotice() {
  window.alert('こちらはプレビュー版のため、写真のダウンロードはできません。')
}

function setDownload(button, photo) {
  button.setAttribute('aria-label', `写真 ${photo.number} をダウンロード`)
  button.addEventListener('click', showDownloadNotice)
}

function photoCard(photo) {
  photo.src ??= placeholder(photo.number)
  const card = photoTemplate.content.firstElementChild.cloneNode(true)
  const enlarge = card.querySelector('.enlarge')
  enlarge.setAttribute('aria-label', `${photo.category.label}の写真 ${photo.number} を拡大`)
  enlarge.setAttribute('aria-haspopup', 'dialog')
  card.querySelector('img').src = photo.src
  enlarge.addEventListener('click', () => {
    showPhoto(visiblePhotos.indexOf(photo))
    viewer.showModal()
  })
  setDownload(card.querySelector('.save'), photo)
  return card
}

function renderSection(group) {
  const section = document.createElement('section')
  section.setAttribute('aria-labelledby', group.id)
  section.innerHTML = `
    <div class="section-head">
      <h2 id="${group.id}">
        <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#${group.icon}"/></svg>
        ${group.label}
      </h2>
      <span class="dates">${dateRange(group.start, group.end).slice(5)}</span>
      <span class="total">${group.photos.length}枚</span>
    </div>
    <div class="grid"></div>`
  section.querySelector('.grid').append(...group.photos.map(photoCard))
  return section
}

function selectGroup(selected) {
  visiblePhotos = selected.photos
  for (const button of filters.children) {
    button.setAttribute('aria-pressed', String(button.dataset.group === selected.id))
  }
  const sections = selected === all ? groups : [selected]
  gallery.replaceChildren(...sections.map(renderSection))
  document.querySelector('#status').textContent = `${selected.label}、${visiblePhotos.length}枚の写真を表示中`
}

function showPhoto(index) {
  currentIndex = (index + visiblePhotos.length) % visiblePhotos.length
  const photo = visiblePhotos[currentIndex]
  const title = `${photo.category.label}　No. ${photo.number}`
  document.querySelector('#photo-title').textContent = title
  taken.dateTime = photo.takenAt
  taken.textContent = displayDate(photo.takenAt.slice(0, 10)) + ' ' + photo.takenAt.slice(11, 16)
  preview.alt = title + '（仮画像）'
  preview.src = photo.src
  setDownload(saveCurrent, photo)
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

document.querySelector('#period').textContent = dateRange(schedule[0].start, schedule.at(-1).end)
for (const group of [all, ...groups]) {
  const button = document.createElement('button')
  button.type = 'button'
  button.dataset.group = group.id
  button.setAttribute('aria-label', `${group.label}、${group.photos.length}枚`)
  button.innerHTML = `${group.label}<span class="count">${group.photos.length}</span>`
  button.addEventListener('click', () => selectGroup(group))
  filters.append(button)
}
selectGroup(all)
