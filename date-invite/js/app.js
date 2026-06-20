/* =====================================================================
   ОТПРАВКА ДАННЫХ НА ПОЧТУ — через FormSubmit (без регистрации и ключей)
   ---------------------------------------------------------------------
   Данные со свидания приходят на этот адрес:
*/
const RECIPIENT_EMAIL = 'forthedateneed@gmail.com'
/*
   ВАЖНО (сделать один раз):
   При самой ПЕРВОЙ отправке формы FormSubmit пришлёт на forthedateneed@gmail.com
   письмо "Activate Form / Confirm your email". Открой его и нажми кнопку
   активации — после этого все данные будут приходить автоматически.
   Совет: отправь форму сам(а) один раз для активации, прежде чем давать сайт ей.

   ВАЖНО #2: отправка работает только на "живом" сайте (хостинг или открытый
   файл index.html в браузере). Внутри онлайн-предпросмотров запрос может
   блокироваться — это нормально, на развёрнутом сайте всё работает.
===================================================================== */
const FORM_ENDPOINT = 'https://formsubmit.co/ajax/' + RECIPIENT_EMAIL

/* ОТЛАДКА: пока true — на странице показывается реальный ответ FormSubmit.
   ОБЯЗАТЕЛЬНО поставь false перед тем, как отправить сайт Аяжан! */
const DEBUG = false

/* ---------- state ---------- */
const dateState = { category: null, date: null, time: null }

/* ---------- navigation ---------- */
function showView(id) {
	document.querySelectorAll('.view').forEach(v => v.classList.remove('active'))
	const el = document.getElementById('view-' + id)
	el.classList.add('active')
	window.scrollTo({ top: 0, behavior: 'smooth' })
}

/* ---------- floating hearts ---------- */
;(function makeHearts() {
	const wrap = document.getElementById('hearts')
	const glyphs = ['❤️', '💕', '💖', '🤍', '💗', '💘']
	for (let i = 0; i < 14; i++) {
		const s = document.createElement('span')
		s.textContent = glyphs[i % glyphs.length]
		s.style.left = Math.random() * 100 + 'vw'
		s.style.fontSize = 12 + Math.random() * 22 + 'px'
		s.style.animationDuration = 9 + Math.random() * 9 + 's'
		s.style.animationDelay = Math.random() * 9 + 's'
		wrap.appendChild(s)
	}
})()

/* ---------- runaway "No" button (3 dodges, then catchable) ---------- */
const noBtn = document.getElementById('noBtn')
let dodges = 0
let homeX = null,
	homeY = null // "домашняя" позиция кнопки
function dodgeNo(e) {
	if (e && e.type === 'touchstart' && e.cancelable) e.preventDefault()
	if (dodges >= 3) return // пойман — теперь по нему можно нажать
	dodges++

	const pad = 10
	const w = noBtn.offsetWidth,
		h = noBtn.offsetHeight
	const rect = noBtn.getBoundingClientRect()

	// запомнить дом при первом уклонении
	if (homeX === null) {
		homeX = rect.left
		homeY = rect.top
	}

	const ccx = rect.left + w / 2,
		ccy = rect.top + h / 2 // центр кнопки

	// координаты указателя / пальца
	let px = ccx,
		py = ccy
	if (e && e.touches && e.touches[0]) {
		px = e.touches[0].clientX
		py = e.touches[0].clientY
	} else if (e && e.clientX != null) {
		px = e.clientX
		py = e.clientY
	}

	// направление "от указателя"; если совпали — случайное
	let dx = ccx - px,
		dy = ccy - py
	if (Math.hypot(dx, dy) < 1) {
		const a = Math.random() * Math.PI * 2
		dx = Math.cos(a)
		dy = Math.sin(a)
	}
	const len = Math.hypot(dx, dy) || 1

	// маленький шаг от текущей позиции
	const hop = 34
	let nx = rect.left + (dx / len) * hop
	let ny = rect.top + (dy / len) * hop

	// не отходить далеко от дома: макс. радиус ~55px
	const maxR = 55
	let offx = nx - homeX,
		offy = ny - homeY
	const off = Math.hypot(offx, offy)
	if (off > maxR) {
		nx = homeX + (offx / off) * maxR
		ny = homeY + (offy / off) * maxR
	}

	// и всё равно держать в пределах окна
	nx = Math.max(pad, Math.min(window.innerWidth - w - pad, nx))
	ny = Math.max(pad, Math.min(window.innerHeight - h - pad, ny))

	noBtn.style.position = 'fixed'
	noBtn.style.left = nx + 'px'
	noBtn.style.top = ny + 'px'
	noBtn.style.transform = 'rotate(' + (Math.random() * 8 - 4) + 'deg)'
	if (dodges >= 3) noBtn.textContent = 'ну ладно, нет так нет 😔'
}
function resetNo() {
	dodges = 0
	homeX = null
	homeY = null
	noBtn.removeAttribute('style')
	noBtn.textContent = 'нет 😢'
}
noBtn.addEventListener('mouseenter', dodgeNo)
noBtn.addEventListener('touchstart', dodgeNo, { passive: false })
noBtn.addEventListener('click', () => {
	resetNo()
	showView('goodbye')
})

/* ---------- category selection ---------- */
const catNext = document.getElementById('catNext')
document.querySelectorAll('#cats .cat').forEach(c => {
	c.addEventListener('click', () => {
		document
			.querySelectorAll('#cats .cat')
			.forEach(x => x.classList.remove('selected'))
		c.classList.add('selected')
		dateState.category = c.dataset.cat
		catNext.disabled = false
	})
})

/* ---------- date & time logic ---------- */
const dateInput = document.getElementById('dateInput')
const timeInput = document.getElementById('timeInput')
const dtErr = document.getElementById('dtErr')
const DAY_NAMES = [
	'Воскресенье',
	'Понедельник',
	'Вторник',
	'Среда',
	'Четверг',
	'Пятница',
	'Суббота',
]

// сегодня как минимальная дата
;(function () {
	const t = new Date()
	const iso =
		t.getFullYear() +
		'-' +
		String(t.getMonth() + 1).padStart(2, '0') +
		'-' +
		String(t.getDate()).padStart(2, '0')
	dateInput.min = iso
})()

// будни (Пн–Пт) -> с 20:00 ; выходные (Сб, Вс) -> с 13:00  (можно поменять при желании)
function startHourFor(day) {
	return day >= 1 && day <= 5 ? 20 : 13
}

function buildSlots(day) {
	const start = startHourFor(day)
	const slots = []
	for (let h = start; h <= 23; h++) {
		slots.push(String(h).padStart(2, '0') + ':00')
		slots.push(String(h).padStart(2, '0') + ':30')
	}
	slots.push('00:00') // полночь — верхняя граница
	return slots
}

dateInput.addEventListener('change', () => {
	dtErr.textContent = ''
	const v = dateInput.value
	if (!v) {
		timeInput.innerHTML = '<option value="">Сначала выбери день</option>'
		timeInput.disabled = true
		return
	}
	const [y, m, d] = v.split('-').map(Number)
	const day = new Date(y, m - 1, d).getDay()
	const slots = buildSlots(day)
	timeInput.innerHTML =
		'<option value="">— выбери время —</option>' +
		slots
			.map(
				s =>
					'<option value="' +
					s +
					'">' +
					(s === '00:00' ? '00:00 (полночь)' : s) +
					'</option>',
			)
			.join('')
	timeInput.disabled = false
})

/* ---------- debug panel (показывает ответ FormSubmit на странице) ---------- */
function showDebug(text) {
	if (!DEBUG) return
	let box = document.getElementById('debugBox')
	if (!box) {
		box = document.createElement('div')
		box.id = 'debugBox'
		box.style.cssText =
			'position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;' +
			'background:#1a0f1d;color:#ffe3dc;border:1px solid #ff6f6a;border-radius:12px;' +
			'padding:12px 14px;font:13px/1.45 ui-monospace,Menlo,Consolas,monospace;' +
			'max-height:42vh;overflow:auto;white-space:pre-wrap;' +
			'box-shadow:0 12px 30px rgba(0,0,0,.55);'
		document.body.appendChild(box)
	}
	box.textContent = '🐞 DEBUG (выключи: DEBUG=false в app.js)\n\n' + text
}

/* ---------- finish: send email, then thank-you ---------- */
async function finish() {
	dtErr.textContent = ''
	dateState.date = dateInput.value
	dateState.time = timeInput.value

	if (!dateState.date) {
		dtErr.textContent = 'Выбери, пожалуйста, день 🙏'
		return
	}
	if (!dateState.time) {
		dtErr.textContent = 'И выбери удобное время 🙏'
		return
	}

	const [y, m, d] = dateState.date.split('-').map(Number)
	const dayName = DAY_NAMES[new Date(y, m - 1, d).getDay()]
	const prettyDate =
		String(d).padStart(2, '0') +
		'.' +
		String(m).padStart(2, '0') +
		'.' +
		y +
		' (' +
		dayName +
		')'

	const btn = document.getElementById('finishBtn')
	btn.disabled = true
	const old = btn.textContent
	btn.textContent = 'отправляю… 💌'

	// отправка письма на forthedateneed@gmail.com (best-effort: даже если не ушло, переходим к финалу)
	try {
		const res = await fetch(FORM_ENDPOINT, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Accept: 'application/json',
			},
			body: JSON.stringify({
				_subject: '💗 Аяжан согласилась на свидание!',
				_template: 'table',
				_captcha: 'false',
				Имя: 'Аяжан',
				'Категория свидания': dateState.category,
				Дата: prettyDate,
				Время: dateState.time,
			}),
		})
		// читаем реальный ответ FormSubmit
		let bodyText
		try {
			bodyText = JSON.stringify(await res.clone().json(), null, 2)
		} catch {
			bodyText = await res.text()
		}
		if (!res.ok) console.warn('FormSubmit ответил статусом', res.status)
		showDebug(
			'HTTP ' +
				res.status +
				' ' +
				res.statusText +
				'\nОтвет FormSubmit:\n' +
				bodyText +
				'\n\nЕсли success:"true" — письмо ушло (проверь почту/спам).' +
				'\nЕсли просят активировать — открой письмо "Activate Form" на forthedateneed@gmail.com.',
		)
	} catch (err) {
		console.error('Не удалось отправить письмо:', err)
		showDebug(
			'СЕТЕВАЯ ОШИБКА — запрос не ушёл.\n' +
				err +
				'\n\nВероятные причины:\n• страница открыта как file:// (нужен Live Server / хостинг)\n• это онлайн-предпросмотр (там запросы блокируются)',
		)
	}

	// сводка на финальной странице
	document.getElementById('summary').innerHTML =
		'<div><span>Свидание</span><span>' +
		dateState.category +
		'</span></div>' +
		'<div><span>День</span><span>' +
		prettyDate +
		'</span></div>' +
		'<div><span>Время</span><span>' +
		(dateState.time === '00:00' ? '00:00 (полночь)' : dateState.time) +
		'</span></div>'

	btn.disabled = false
	btn.textContent = old
	showView('thanks')
}
