(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const form = byId('booking');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dateButton = byId('date');
  const timeButton = byId('time');
  const guests = byId('guests');
  const calendar = byId('calendar-dialog');
  const timeDialog = byId('time-dialog');
  const days = byId('days');
  const custom = byId('custom');
  const delivery = byId('send-request');
  const reply = byId('reply');
  const edit = byId('edit-request');
  const title = byId('request-title');
  const error = byId('send-error');
  const notice = byId('request-info');
  const proceed = byId('proceed');
  const home = document.querySelector('.home');
  if (home && location.protocol === 'file:' && home.getAttribute('href') === '../#inizio') {
    home.href = '../index.html#inizio';
  }
  const choice = { date: '', time: '' };
  let month;

  // Giorni civili espressi in ISO. Le operazioni del calendario non dipendono
  // dal fuso del telefono o dal passaggio fra ora solare e ora legale.
  const clock = new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  function inRome() {
    const { year, month, day, hour, minute } = Object.fromEntries(
      clock.formatToParts(new Date()).map(({ type, value }) => [type, value])
    );
    return { date: year+'-'+month+'-'+day, time: hour+':'+minute };
  }
  const pad = n => String(n).padStart(2, '0');
  const iso = date => date.toISOString().slice(0, 10);
  const calendarDate = day => new Date(day+'T12:00:00Z');
  function addDays(day, n) {
    const date = calendarDate(day);
    date.setUTCDate(date.getUTCDate() + n);
    return iso(date);
  }
  function changeMonth(day, n) {
    const date = calendarDate(day);
    date.setUTCMonth(date.getUTCMonth() + n, 1);
    return iso(date);
  }
  function italian(day, format = { dateStyle: 'full' }) {
    return calendarDate(day).toLocaleDateString('it-IT', { ...format, timeZone: 'UTC' });
  }
  function firstDay(now) {
    return now.time === '23:59' ? addDays(now.date, 1) : now.date;
  }
  function pastTime(value, now) {
    return choice.date === now.date && value <= now.time;
  }
  function announce(text) {
    byId('announcement').textContent = text;
  }
  function showError(id, message = '') {
    byId(id+'-error').textContent = message;
    if (message) byId(id).setAttribute('aria-invalid', 'true');
    else byId(id).removeAttribute('aria-invalid');
  }
  function lift(element, distance = 5) {
    if (reduced.matches) return;
    element.style.setProperty('--shift',distance+'px');
    if (element.classList.contains('changed')) {
      element.classList.remove('changed');
      void element.offsetWidth;
    }
    element.classList.add('changed');
  }
  form.addEventListener('animationend',event => {
    if (event.animationName === 'lift') event.target.classList.remove('changed');
  });
  function select(id, value, text) {
    choice[id] = value;
    const button = byId(id);
    button.querySelector('span').textContent = text;
    if (value) lift(button.querySelector('span'));
    button.classList.toggle('chosen', !!value);
    button.setAttribute('aria-label', (id === 'date' ? 'Data, ' : 'Orario, ') +
      (id === 'date' && value ? italian(value) : text));
    showError(id);
  }
  select('date', '', 'Scegli la data');
  select('time', '', 'Scegli l’ora');

  // I dialoghi nativi gestiscono Esc, il ritorno del focus e la navigazione Tab.
  for (const dialog of [calendar, timeDialog]) {
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
  }

  function renderMonth(focusDay) {
    const now = inRome();
    const min = firstDay(now);
    const last = calendarDate(month);
    last.setUTCMonth(last.getUTCMonth()+1,0);
    const heading = italian(month, {month:'long', year:'numeric'});
    byId('month').textContent = heading[0].toUpperCase()+heading.slice(1);
    byId('prev').disabled = month <= changeMonth(min, 0);
    byId('next-month').disabled = month === '9999-12-01';
    const offset = (calendarDate(month).getUTCDay()+6)%7;
    const preferred = focusDay || choice.date;
    const focus = preferred >= month && preferred <= iso(last) && preferred >= min ?
      preferred : (min > month ? min : month);
    days.replaceChildren();
    const count = last.getUTCDate();
    for (let i=1; i<=count; i++) {
      const day = month.slice(0,8)+pad(i);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = i;
      button.dataset.day = day;
      button.tabIndex = day === focus ? 0 : -1;
      button.disabled = day < min;
      if (i===1) button.style.gridColumnStart = offset+1;
      button.setAttribute('aria-label',italian(day));
      button.setAttribute('aria-pressed',String(day===choice.date));
      if (day === now.date) button.setAttribute('aria-current','date');
      days.append(button);
    }
  }
  function focusDate() {
    days.querySelector('[tabindex="0"]')?.focus({preventScroll:true});
  }
  dateButton.onclick = () => {
    const min = firstDay(inRome());
    month = changeMonth(choice.date >= min ? choice.date : min, 0);
    renderMonth();
    calendar.showModal();
    focusDate();
  };
  byId('prev').onclick = () => {
    month = changeMonth(month, -1);
    renderMonth();
    if (byId('prev').disabled) focusDate();
  };
  byId('next-month').onclick = () => {
    month = changeMonth(month, 1);
    renderMonth();
  };
  days.addEventListener('keydown', event => {
    const day = event.target.dataset.day;
    if (!day) return;
    const weekday = (calendarDate(day).getUTCDay()+6)%7;
    const jumps = { ArrowRight:1, ArrowLeft:-1, ArrowDown:7, ArrowUp:-7, Home:-weekday, End:6-weekday };
    let target;
    if (Object.hasOwn(jumps, event.key)) target = addDays(day, jumps[event.key]);
    else if (event.key === 'PageUp' || event.key === 'PageDown') {
      const start = changeMonth(day, event.key === 'PageDown' ? 1 : -1);
      const end = addDays(changeMonth(start,1),-1);
      const sameDay = start.slice(0,8)+day.slice(8);
      target = sameDay > end ? end : sameDay;
    } else return;
    event.preventDefault();
    if (target < firstDay(inRome())) return;
    month = changeMonth(target,0);
    renderMonth(target);
    focusDate();
  });
  days.addEventListener('click', event => {
    const day = event.target.dataset.day;
    if (!day) return;
    const now = inRome();
    if (day < firstDay(now)) {
      month = changeMonth(firstDay(now),0);
      renderMonth();
      focusDate();
      return;
    }
    const short = italian(day,{day:'numeric', month:'short',year:'numeric'});
    select('date', day, short);
    calendar.close();
    announce(italian(day));
    if (choice.time && pastTime(choice.time,now)) {
      select('time','','Scegli l’ora');
      showError('time','Scegli un orario futuro.');
      timeButton.focus();
    }
  });

  // Sono esempi di orari richiesti. La sala decide se il tavolo è disponibile.
  const suggestions = [
    ['Pranzo', ['12:30','13:00','13:30','14:00']],
    ['Cena', ['19:30','20:00','20:30','21:00','21:30','22:00','22:30','23:00']]
  ];
  function chooseTime(value) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
      showError('custom','Indica un orario valido.');
      custom.focus();
      return;
    }
    if (pastTime(value,inRome())) {
      showError('custom','Questo orario è già passato. Scegline uno successivo.');
      custom.focus();
      return;
    }
    select('time',value,value);
    timeDialog.close();
    announce('Ore '+value);
  }
  timeButton.onclick = () => {
    const now = inRome();
    if (choice.date && choice.date < firstDay(now)) {
      showError('date','Scegli una nuova data.');
      dateButton.focus();
      return;
    }
    const times = byId('times');
    times.replaceChildren();
    for (const [title,values] of suggestions) {
      const section = document.createElement('section');
      const heading = document.createElement('h3');
      heading.textContent = title;
      const row = document.createElement('div');
      row.className = 'hours';
      for (const value of values) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = value;
        button.disabled = pastTime(value,now);
        button.setAttribute('aria-pressed',String(value === choice.time));
        button.onclick = () => chooseTime(value);
        row.append(button);
      }
      section.append(heading,row);
      times.append(section);
    }
    custom.value = choice.time;
    showError('custom');
    timeDialog.showModal();
    (times.querySelector('[aria-pressed=true]:enabled') || times.querySelector('button:enabled') || custom).focus({preventScroll:true});
  };
  byId('other').onsubmit = event => {
    event.preventDefault();
    chooseTime(custom.value);
  };
  custom.oninput = () => showError('custom');

  function updateCounter() {
    const value = guests.valueAsNumber;
    byId('less').disabled = value <= Number(guests.min);
    byId('more').disabled = value >= Number(guests.max);
    if (guests.validity.valid) showError('guests');
  }
  function adjust(amount) {
    const value = guests.validity.valid ? guests.valueAsNumber : 1;
    guests.value = Math.max(1, Math.min(Number(guests.max), value + amount));
    lift(guests, amount*6);
    updateCounter();
    announce(guests.value + (guests.value==='1' ? ' persona' : ' persone'));
  }
  byId('less').onclick = () => adjust(-1);
  byId('more').onclick = () => adjust(1);
  guests.oninput = updateCounter;
  guests.onfocus = () => guests.select();
  byId('name').oninput = () => showError('name');
  updateCounter();

  function validate() {
    const now = inRome();
    const errors = {
      date: !choice.date ? 'Scegli il giorno.' : choice.date < firstDay(now) ? 'Scegli una nuova data.' : '',
      time: !choice.time ? 'Scegli l’ora.' : pastTime(choice.time,now) ? 'Scegli un orario futuro.' : '',
      guests: guests.validity.valid ? '' : 'Indica un numero intero da 1 a 999.',
      name: /\p{L}/u.test(byId('name').value) ? '' : 'Indica il nome per il tavolo.'
    };
    for (const [id, text] of Object.entries(errors)) showError(id,text);
    const first = Object.keys(errors).find(id => errors[id]);
    if (first) {
      byId(first).focus();
      announce(Object.values(errors).filter(Boolean).join(' '));
      return false;
    }
    return true;
  }
  function message() {
    const name = byId('name').value.trim().replace(/\s+/gu,' ');
    const note = byId('notes').value.trim();
    const party = guests.valueAsNumber === 1 ? 'una persona' : guests.valueAsNumber + ' persone';
    return [
      'Buongiorno, sono '+name+'.\nVorrei prenotare un tavolo per '+party+' '+italian(choice.date)+' alle '+choice.time+'.',
      note,
      'Mi confermate la disponibilità? Grazie!'
    ].filter(Boolean).join('\n\n');
  }
  // Invio da un campo non deve aprire un'app senza una scelta esplicita.
  form.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && event.target.matches('input')) {
      event.preventDefault();
      if (event.target === guests) byId('name').focus();
      else byId('via-whatsapp').focus();
    }
  });
  // La richiesta email resta nel dialogo. Solo WhatsApp apre un'altra app.
  let sending = false;
  let sent = false;

  function setHeading(lead, emphasis) {
    title.querySelector('span').textContent = lead;
    title.querySelector('em').textContent = emphasis;
  }

  function busy(value) {
    sending = value;
    delivery.setAttribute('aria-busy',String(value));
    proceed.disabled = edit.disabled = reply.readOnly = value;
    proceed.textContent = value ? 'Invio in corso…' : 'Invia richiesta';
  }

  function dismiss() {
    if (!sending) notice.close();
  }
  edit.onclick = dismiss;
  notice.addEventListener('cancel', event => { if (sending) event.preventDefault(); });
  notice.addEventListener('click', event => { if (event.target === notice) dismiss(); });
  reply.oninput = () => {
    showError('reply');
    error.textContent = '';
  };

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (sending || notice.open || !validate()) return;
    const email = event.submitter === byId('via-email');
    if (!email && event.submitter !== byId('via-whatsapp')) {
      byId('via-whatsapp').focus();
      return;
    }
    sent = false;
    edit.hidden = false;
    error.textContent = '';
    showError('reply');
    byId('reply-field').hidden = reply.disabled = !email;
    const party = guests.valueAsNumber === 1 ? '1 persona' : guests.valueAsNumber + ' persone';
    byId('request-summary').textContent = italian(choice.date,{day:'numeric', month:'long',year:'numeric'})+
      ' · '+choice.time+' · '+party;
    setHeading(email ? 'Richiesta di' : 'Attendi la nostra',email ? 'prenotazione' : 'conferma');
    byId('request-step').textContent = email ? 'Ti risponderemo via email.' : 'Invia la richiesta su WhatsApp.';
    proceed.textContent = email ? 'Invia richiesta' : 'Apri WhatsApp';
    notice.showModal();
    notice.scrollTop = 0;
  });

  function accepted() {
    sent = true;
    setHeading('Richiesta','inviata');
    byId('request-step').textContent = 'Grazie, ti risponderemo via email.';
    edit.hidden = byId('reply-field').hidden = reply.disabled = true;
    proceed.textContent = 'Chiudi';
    // Il riepilogo rimane visibile, i dati dei campi vengono cancellati.
    delivery.reset();
    form.reset();
    select('date','','Scegli la data');
    select('time','','Scegli l’ora');
    updateCounter();
    title.focus();
    notice.scrollTop = 0;
  }

  delivery.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending) return;
    if (sent) return dismiss();
    if (!validate()) {
      dismiss();
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    if (reply.disabled) {
      dismiss();
      window.location.assign(form.action + '?text=' + encodeURIComponent(message()));
      return;
    }

    reply.value = reply.value.trim();
    if (!reply.validity.valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(reply.value)) {
      showError('reply','Inserisci un indirizzo email valido.');
      reply.focus();
      return;
    }
    if (byId('website').value) {
      error.textContent = 'Invio bloccato. Chiamaci allo 0964 368776.';
      return;
    }
    showError('reply');
    error.textContent = '';
    const data = {
      _subject: 'Sciabaka · Richiesta tavolo del '+italian(choice.date,{dateStyle:'short'})+' alle '+choice.time,
      _template: 'table',
      Nome: byId('name').value.trim().replace(/\s+/gu,' '),
      email: reply.value,
      Data: italian(choice.date),
      Ora: choice.time,
      Persone: guests.valueAsNumber,
      Note: byId('notes').value.trim() || 'Nessuna'
    };

    busy(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),20000);
    let ok = false;
    try {
      const response = await fetch('https://formsubmit.co/ajax/'+form.dataset.email, {
        method: 'POST', credentials: 'omit', redirect: 'error', referrerPolicy: 'origin',
        headers: {Accept:'application/json','Content-Type':'application/json'},
        body: JSON.stringify(data), signal: controller.signal
      });
      // FormSubmit restituisce anche HTTP 200 con success: "false" prima dell’attivazione.
      const result = await response.json();
      ok = response.ok && (result?.success === true || result?.success === 'true');
      if (!ok) {
        error.textContent = 'Invio via email non riuscito. Riprova più tardi, scegli WhatsApp o chiamaci allo 0964 368776.';
      }
    } catch {
      error.textContent = 'Non abbiamo potuto verificare l’invio. Prima di riprovare, chiamaci allo 0964 368776.';
    } finally {
      clearTimeout(timeout);
      busy(false);
    }
    if (ok) accepted();
    else {
      proceed.focus({preventScroll:true});
      error.scrollIntoView({block:'nearest'});
    }
  });
})();
