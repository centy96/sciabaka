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
  const mailHelp = byId('email-help');
  const mailDraft = byId('compose-email');
  const mailBody = byId('mail-body');
  const notice = byId('request-info');
  const proceed = byId('proceed');
  const home = document.querySelector('.home');
  if (home && location.protocol === 'file:' && home.getAttribute('href') === '../#inizio') {
    home.href = '../index.html#inizio';
  }
  byId('mail-address').textContent = form.dataset.email;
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
    resetDraft();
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
    resetDraft();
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
  // La bozza resta nel dispositivo fino all'invio dall'app scelta.
  function resetDraft() {
    mailHelp.open = false;
    mailHelp.hidden = true;
    mailDraft.removeAttribute('href');
    mailBody.value = '';
    byId('copy-result').textContent = '';
  }
  form.addEventListener('input', resetDraft);
  byId('prenota').addEventListener('close', resetDraft);
  byId('copy-request').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(mailBody.value);
      byId('copy-result').textContent = 'Testo copiato.';
    } catch {
      mailBody.focus();
      mailBody.select();
      byId('copy-result').textContent = 'Copia il testo selezionato.';
    }
  });
  function openMail(text) {
    const subject = 'Richiesta di prenotazione per '+italian(choice.date,{dateStyle:'short'})+' alle '+choice.time;
    mailDraft.href = 'mailto:'+form.dataset.email+'?subject='+encodeURIComponent(subject)+
      '&body='+encodeURIComponent(text.replace(/\r?\n/g, '\r\n'));
    mailBody.value = text;
    mailHelp.hidden = false;
    mailDraft.click();
    mailHelp.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  // Invio da un campo non deve aprire un'app senza una scelta esplicita.
  form.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && event.target.matches('input')) {
      event.preventDefault();
      if (event.target === guests) byId('name').focus();
      else byId('via-whatsapp').focus();
    }
  });
  // La persona legge il riepilogo prima di passare all'app esterna.
  byId('edit-request').onclick = () => notice.close();
  notice.addEventListener('click', event => {
    if (event.target === notice) notice.close();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!validate()) return;
    const email = event.submitter === byId('via-email');
    if (!email && event.submitter !== byId('via-whatsapp')) {
      byId('via-whatsapp').focus();
      return;
    }
    const party = guests.valueAsNumber === 1 ? '1 persona' : guests.valueAsNumber + ' persone';
    byId('request-summary').textContent = italian(choice.date,{day:'numeric', month:'long',year:'numeric'})+
      ' · '+choice.time+' · '+party;
    byId('request-step').textContent = email ? 'Invia la richiesta via email.' : 'Invia la richiesta su WhatsApp.';
    proceed.textContent = email ? 'Apri l’email' : 'Apri WhatsApp';
    proceed.onclick = () => {
      notice.close();
      if (!validate()) return;
      resetDraft();
      if (email) openMail(message());
      else window.location.assign(form.action + '?text=' + encodeURIComponent(message()));
    };
    notice.showModal();
  });

})();
