'use strict';

const staff = ['Avery Chen', 'Sam Rivera'];
const stages = {new: 'New', qualified: 'Qualified', won: 'Won', lost: 'Lost'};
const taskStatuses = {todo: 'To do', in_progress: 'In progress', done: 'Done', cancelled: 'Cancelled'};
const bookingStatuses = {scheduled: 'Scheduled', cancelled: 'Cancelled'};
const clients = [
  {id: 1, name: 'Harbor Studio', email: 'hello@harbor.example', phone: '+15550101001'},
  {id: 2, name: 'Juniper Workshop', email: 'team@juniper.example', phone: '+15550101002'},
  {id: 3, name: 'Northline Repair', email: 'contact@northline.example', phone: '+15550101003'},
];
const records = {
  clients,
  deals: [
    {id: 4, name: 'Studio maintenance plan', client: 1, owner: staff[0], amount: '1200', status: 'qualified'},
    {id: 5, name: 'Repair intake', client: 3, owner: staff[1], amount: '450', status: 'new'},
  ],
  tasks: [
    {id: 6, name: 'Send Harbor estimate', client: 1, owner: staff[0], date: '2027-01-12', status: 'todo'},
    {id: 7, name: 'Confirm repair requirements', client: 3, owner: staff[1], date: '2027-01-13', status: 'in_progress'},
  ],
  calendar: [
    {id: 8, client: 1, owner: staff[0], start: '2027-01-12T10:00', end: '2027-01-12T11:00', status: 'scheduled'},
    {id: 9, client: 2, owner: staff[1], start: '2027-01-12T11:30', end: '2027-01-12T12:15', status: 'scheduled'},
  ],
};

const sections = {
  clients: {title: 'Clients', singular: 'client', intro: 'Find contact details and keep the shared directory up to date.',
    headings: ['Client', 'Email', 'Phone'], keys: ['name', 'email', 'phone']},
  deals: {title: 'Deals', singular: 'deal', intro: 'Follow opportunities from first contact to a won or lost deal.',
    headings: ['Deal', 'Client', 'Owner', 'Amount', 'Stage'], keys: ['name', 'client', 'owner', 'amount', 'status'], statuses: stages},
  tasks: {title: 'Tasks', singular: 'task', intro: 'Assign follow-up work and track what is complete.',
    headings: ['Task', 'Client', 'Owner', 'Due', 'Status'], keys: ['name', 'client', 'owner', 'date', 'status'], statuses: taskStatuses},
  calendar: {title: 'Calendar', singular: 'appointment', intro: 'Book or reschedule visits. The schedule uses your browser’s local time.',
    headings: ['Client', 'Employee', 'Starts', 'Ends', 'Status'], keys: ['client', 'owner', 'start', 'end', 'status'], statuses: bookingStatuses},
};

const screen = document.querySelector('#screen');
const notice = document.querySelector('#notice');
const dialog = document.querySelector('#editor');
const form = document.querySelector('#record-form');
const currency = new Intl.NumberFormat('en', {style: 'currency', currency: 'USD'});
const dateTime = new Intl.DateTimeFormat('en', {dateStyle: 'medium', timeStyle: 'short'});
const date = new Intl.DateTimeFormat('en', {dateStyle: 'medium'});
const filters = {clients: '', deals: '', tasks: '', calendar: ''};
let nextId = 10;
let current = '';
let editorState;
let assistantKind = 'tasks';
let proposal;
let proposalTimer;

function html(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function clientName(id) {
  return clients.find(client => client.id === id)?.name ?? '—';
}

function formatted(key, entry, section) {
  const value = entry[key];
  if (key === 'client') return clientName(value);
  if (key === 'status') return section.statuses[value];
  if (key === 'amount') return currency.format(Number(value));
  if (key === 'date' && value) return date.format(new Date(value + 'T00:00'));
  if ((key === 'start' || key === 'end') && value) return dateTime.format(new Date(value));
  return value || '—';
}

function heading(title, subtitle, action = '') {
  return '<header class="page-heading"><div><h1>' + title + '</h1><p>' + subtitle + '</p></div>' + action + '</header>';
}

function overview() {
  const openDeals = records.deals.filter(deal => ['new', 'qualified'].includes(deal.status));
  const openTasks = records.tasks.filter(task => ['todo', 'in_progress'].includes(task.status));
  const planned = records.calendar.filter(booking => booking.status === 'scheduled')
    .sort((first, second) => first.start.localeCompare(second.start));
  const tiles = [
    ['clients', clients.length, 'Client contacts'], ['deals', openDeals.length, 'Open deals'],
    ['tasks', openTasks.length, 'Open tasks'], ['calendar', planned.length, 'Scheduled visits'],
  ].map(([page, count, label]) => '<a class="metric" href="#' + page + '"><strong>' + count + '</strong>' + label + '</a>').join('');
  return '<section class="hero"><h1>Client work at a glance</h1><p>Keep client contacts, opportunities and scheduled work in one workspace.</p>'
    + '<a class="button" href="#clients">Open client directory</a></section><div class="metrics">' + tiles + '</div>'
    + '<div class="activity"><section class="panel"><h2>Open work</h2><p>'
    + (openTasks.length ? html(openTasks[0].name) + ' · ' + html(openTasks[0].owner) : 'All tasks are up to date.')
    + '</p><a href="#tasks">Open tasks</a></section><section class="panel"><h2>First scheduled visit</h2><p>'
    + (planned.length ? html(clientName(planned[0].client)) + ' · ' + html(dateTime.format(new Date(planned[0].start))) : 'No visits scheduled.')
    + '</p><a href="#calendar">Open calendar</a></section></div>';
}

function sectionPage(page) {
  const section = sections[page];
  const label = page === 'calendar' ? 'Book appointment' : 'New ' + section.singular;
  const filter = page === 'clients'
    ? '<label class="field">Search clients<input id="search" type="search" value="' + html(filters.clients) + '" placeholder="Name, email or phone"></label>'
    : '<div class="field"><label for="record-filter">Filter by ' + (page === 'deals' ? 'stage' : 'status')
      + '</label><select id="record-filter">' + options({'': 'All records', ...section.statuses}, filters[page]) + '</select></div>';
  return heading(section.title, section.intro, '<button type="button" class="button" data-new>' + label + '</button>')
    + '<section class="panel" aria-label="' + section.title + ' records"><div class="toolbar">' + filter + '</div>'
    + '<div id="records"></div></section>';
}

function matching(entry) {
  const filter = filters[current];
  if (current === 'clients') {
    const query = filter.trim().toLowerCase();
    return [entry.name, entry.email, entry.phone].some(value => value.toLowerCase().includes(query));
  }
  return !filter || entry.status === filter;
}

function showRecords() {
  const section = sections[current];
  const list = records[current].filter(matching);
  if (current === 'calendar') list.sort((first, second) => first.start.localeCompare(second.start));
  const target = document.querySelector('#records');
  if (!list.length) {
    const filtered = filters[current].trim();
    const actions = filtered
      ? '<button class="button secondary" data-reset-filter>Clear filters</button>'
      : '<button class="button secondary" data-new>Add ' + (current === 'calendar' ? 'an appointment' : 'a ' + section.singular) + '</button>';
    const title = filtered ? 'No matching ' + (current === 'calendar' ? 'appointments' : current)
      : 'There are no ' + (current === 'calendar' ? 'appointments' : current) + ' yet';
    const guidance = filtered && current === 'clients'
      ? 'No contacts match “' + html(filtered) + '”. Try another name, email or phone.'
      : filtered ? 'Choose another filter or show all records.' : 'Add the first record to this demo.';
    target.innerHTML = '<div class="empty"><div role="status"><h2>' + title + '</h2><p>' + guidance + '</p></div>' + actions + '</div>';
    return;
  }
  const columns = [...section.headings, 'Actions'];
  const headings = columns.map(label => '<th role="columnheader" scope="col">' + label + '</th>').join('');
  const cell = (label, body) => '<td role="cell"><span class="cell-label" aria-hidden="true">' + label
    + '</span><div>' + body + '</div></td>';
  const rows = list.map(entry => {
    const cells = section.keys.map((key, index) => {
      const value = html(formatted(key, entry, section));
      const complete = ['done', 'won'].includes(entry.status) ? ' complete' : '';
      const body = key === 'status' ? '<span class="chip' + complete + '">' + value + '</span>' : value;
      return cell(columns[index], body);
    }).join('');
    const name = html(entry.name || clientName(entry.client));
    let action = '<button class="button secondary" data-edit="' + entry.id + '" aria-label="Edit ' + name + '">Edit</button>';
    if (current === 'tasks' && ['todo', 'in_progress'].includes(entry.status)) {
      action += '<button class="button secondary" data-complete="' + entry.id + '" aria-label="Complete ' + name + '">Complete</button>';
    }
    if (current === 'calendar') {
      action = entry.status === 'cancelled' ? '<span class="muted">History</span>'
        : '<button class="button secondary" data-edit="' + entry.id + '" aria-label="Reschedule ' + name + '">Reschedule</button>'
          + '<button class="button secondary" data-cancel-booking="' + entry.id + '" aria-label="Cancel ' + name + ' appointment">Cancel</button>';
    }
    return '<tr role="row">' + cells + cell('Actions', action) + '</tr>';
  }).join('');
  target.innerHTML = '<table role="table" aria-label="' + section.title + '"><thead role="rowgroup"><tr role="row">'
    + headings + '</tr></thead><tbody role="rowgroup">' + rows + '</tbody></table>';
}

function options(choices, selected) {
  return Object.entries(choices).map(([key, label]) => '<option value="' + html(key) + '"'
    + (String(selected ?? '') === key ? ' selected' : '') + '>' + html(label) + '</option>').join('');
}

function input(label, key, value = '', attributes = '') {
  return '<div class="field"><label for="field-' + key + '">' + label + '</label>'
    + '<input id="field-' + key + '" name="' + key + '" value="' + html(value) + '" ' + attributes + '></div>';
}

function select(label, key, choices, value, attributes = '') {
  return '<div class="field"><label for="field-' + key + '">' + label + '</label>'
    + '<select id="field-' + key + '" name="' + key + '" ' + attributes + '>' + options(choices, value) + '</select></div>';
}

function clientChoices(optional) {
  return Object.fromEntries(clients.map(client => [client.id, client.name]).concat([['', optional ? 'No client' : 'Choose a client']]));
}

function ownerField(value) {
  return select('Employee', 'owner', Object.fromEntries(staff.map(name => [name, name])), value ?? staff[0], 'required');
}

function fields(page, entry = {}, forProposal = false) {
  if (page === 'clients') {
    return input('Client name', 'name', entry.name, 'required maxlength="200"')
      + input('Email', 'email', entry.email, 'type="email" maxlength="254"')
      + input('Phone', 'phone', entry.phone, 'type="tel" maxlength="16" placeholder="+15550101001"');
  }
  if (page === 'deals') {
    return input('Deal title', 'name', entry.name, 'required maxlength="200"')
      + select('Client', 'client', clientChoices(false), entry.client, 'required') + ownerField(entry.owner)
      + input('Amount (USD)', 'amount', entry.amount, 'type="number" min="0" max="999999999999.99" step="0.01" required')
      + (entry.id ? select('Stage', 'status', stages, entry.status) : '');
  }
  if (page === 'tasks') {
    return input('Task title', 'name', entry.name, 'required maxlength="200"')
      + select('Client (optional)', 'client', clientChoices(true), entry.client) + ownerField(entry.owner)
      + input('Due date (optional)', 'date', entry.date, 'type="date"')
      + (entry.id && !forProposal ? select('Status', 'status', taskStatuses, entry.status) : '');
  }
  return select('Client', 'client', clientChoices(false), entry.client, 'required') + ownerField(entry.owner)
    + input('Start (local time)', 'start', entry.start, 'type="datetime-local" required')
    + input('End (local time)', 'end', entry.end, 'type="datetime-local" required');
}

function readEntry(page, source, original) {
  const data = Object.fromEntries(new FormData(source));
  for (const key of Object.keys(data)) data[key] = data[key].trim();
  if (Object.hasOwn(data, 'client')) data.client = Number(data.client) || null;
  const fallback = {deals: 'new', tasks: 'todo', calendar: 'scheduled'}[page];
  if (fallback) data.status ||= original?.status ?? fallback;
  return data;
}

function validation(page, entry, id) {
  if (Object.hasOwn(entry, 'name') && !entry.name) {
    return {field: 'name', message: 'Enter a ' + (page === 'clients' ? 'client name' : sections[page].singular + ' title') + '.'};
  }
  if (page === 'clients' && entry.phone && !/^\+[1-9]\d{7,14}$/.test(entry.phone)) {
    return {field: 'phone', message: 'Enter a phone number with + followed by 8–15 digits, or leave it blank.'};
  }
  if (['deals', 'calendar'].includes(page) && !entry.client) return {field: 'client', message: 'Choose a client.'};
  if (page !== 'calendar') return null;
  const start = new Date(entry.start).valueOf();
  const end = new Date(entry.end).valueOf();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return {field: 'end', message: 'End time must be after the start time.'};
  }
  if (end - start > 24 * 60 * 60 * 1000) return {field: 'end', message: 'Appointments must be 24 hours or shorter.'};
  const conflict = records.calendar.some(booking => booking.id !== id && booking.status === 'scheduled'
    && booking.owner === entry.owner && start < new Date(booking.end).valueOf() && end > new Date(booking.start).valueOf());
  return conflict ? {field: 'start', message: 'This employee already has a visit during that time. Choose another time or employee.'} : null;
}

function formIssue(source, page, entry, id) {
  const invalid = [...source.elements].find(control => control.willValidate && !control.validity.valid);
  if (!invalid) return validation(page, entry, id);
  const label = invalid.labels[0].textContent;
  const message = invalid.validity.valueMissing ? 'Enter a ' + label.toLowerCase() + '.'
    : invalid.type === 'email' ? 'Enter a valid email address.'
      : invalid.name === 'amount' ? 'Enter an amount from 0 to 999,999,999,999.99 with up to two decimal places.'
        : invalid.validationMessage;
  if (invalid.name === 'client') return {field: 'client', message: 'Choose a client.'};
  if (invalid.name === 'start' || invalid.name === 'end') {
    return {field: invalid.name, message: 'Enter a valid ' + invalid.name + ' date and time.'};
  }
  return {field: invalid.name, message};
}

function clearFormIssue(source) {
  const invalid = source.querySelector('[aria-invalid="true"]');
  if (!invalid) return;
  invalid.removeAttribute('aria-invalid');
  invalid.removeAttribute('aria-describedby');
  source.querySelector('.field-error').remove();
}

function showFormIssue(source, issue) {
  clearFormIssue(source);
  if (!issue) return;
  const control = source.elements.namedItem(issue.field);
  const message = document.createElement('p');
  message.id = control.id + '-error';
  message.className = 'field-error';
  message.setAttribute('role', 'alert');
  message.textContent = issue.message;
  control.after(message);
  control.setAttribute('aria-invalid', 'true');
  control.setAttribute('aria-describedby', message.id);
  control.focus();
}

function announce(message) {
  notice.textContent = message;
  notice.hidden = !message;
}

function openEditor(page, entry, cancelBooking = false) {
  editorState = {page, entry, cancelBooking};
  document.querySelector('#editor-title').textContent = cancelBooking ? 'Cancel appointment'
    : (entry ? 'Edit ' : 'New ') + sections[page].singular;
  document.querySelector('#fields').innerHTML = cancelBooking
    ? '<p>Cancel the visit for <strong>' + html(clientName(entry.client)) + '</strong> starting ' + html(dateTime.format(new Date(entry.start)))
      + '? The cancelled record will remain in the demo schedule.</p>'
    : '<div class="stack">' + fields(page, entry) + '</div>';
  form.querySelector('[type=submit]').textContent = cancelBooking ? 'Cancel demo appointment' : 'Save demo record';
  dialog.showModal();
  form.querySelector(cancelBooking ? 'footer [data-close]' : 'input, select')?.focus();
}

function saveEditor(event) {
  event.preventDefault();
  const {page, entry, cancelBooking} = editorState;
  if (cancelBooking) {
    entry.status = 'cancelled';
  } else {
    const values = readEntry(page, form, entry);
    const issue = formIssue(form, page, values, entry?.id);
    if (issue) return showFormIssue(form, issue);
    if (entry) Object.assign(entry, values);
    else records[page].push({id: nextId++, ...values});
  }
  dialog.close();
  showRecords();
  announce(cancelBooking ? 'Demo appointment cancelled. The record remains in the schedule.' : 'Demo ' + sections[page].singular + ' saved for this session.');
}

function assistantPage() {
  return heading('AI proposal demo', 'Try the confirmation flow with a simulated assistant that uses only these form inputs.')
    + '<div class="assistant-grid"><section class="panel"><h2>Prepare a proposal</h2><form id="assistant-form" class="stack" novalidate><fieldset class="stack" aria-label="Proposal details">'
    + select('Action', 'kind', {tasks: 'Create a task', calendar: 'Create an appointment'}, assistantKind)
    + '<div id="assistant-fields" class="stack">' + fields(assistantKind, {}, true) + '</div>'
    + '<div><button class="button" type="submit">Prepare demo proposal</button></div></fieldset>'
    + '<p class="loading muted" role="status" hidden>Preparing demo proposal…</p>'
    + '<p id="assistant-error" class="error" role="alert" hidden></p></form></section>'
    + '<section class="panel" id="proposal" aria-label="Proposal preview"></section></div>';
}

function showProposal() {
  const target = document.querySelector('#proposal');
  if (!proposal) {
    target.innerHTML = '<h2>Proposal preview</h2><p class="muted">Choose an action and fill out the form to preview the record.</p>';
    return;
  }
  const {page, entry} = proposal;
  const section = sections[page];
  const details = section.keys.filter(key => key !== 'status').map(key => '<dt>'
    + section.headings[section.keys.indexOf(key)] + '</dt><dd>' + html(formatted(key, entry, section)) + '</dd>').join('');
  target.innerHTML = '<h2>Review proposed ' + section.singular + '</h2><p class="muted">Check these exact details before adding a record to the demo.</p>'
    + '<dl class="details">' + details + '</dl><div class="actions"><button class="button" data-confirm-proposal>Confirm demo action</button>'
    + '<button class="button secondary" data-discard>Discard proposal</button></div>';
}

function assistantError(message) {
  const error = document.querySelector('#assistant-error');
  error.textContent = message;
  error.hidden = !message;
}

function prepareProposal(event) {
  event.preventDefault();
  const source = event.currentTarget;
  if (proposalTimer !== undefined) return;
  const page = assistantKind;
  const entry = readEntry(page, source);
  const issue = formIssue(source, page, entry);
  assistantError('');
  showFormIssue(source, issue);
  if (issue) return;
  const button = source.querySelector('[type="submit"]');
  const fieldsGroup = source.querySelector('fieldset');
  const loading = source.querySelector('.loading');
  fieldsGroup.disabled = true;
  button.disabled = true;
  button.textContent = 'Preparing…';
  loading.hidden = false;
  proposal = undefined;
  showProposal();
  proposalTimer = setTimeout(() => {
    proposalTimer = undefined;
    fieldsGroup.disabled = false;
    button.disabled = false;
    button.textContent = 'Prepare demo proposal';
    loading.hidden = true;
    proposal = {page, entry};
    showProposal();
    document.querySelector('[data-confirm-proposal]').focus();
  }, 650);
}

function confirmProposal() {
  if (!proposal) return;
  const {page, entry} = proposal;
  const issue = validation(page, entry);
  if (issue) {
    proposal = undefined;
    showProposal();
    assistantError(issue.message);
    return;
  }
  records[page].push({id: nextId++, ...entry});
  proposal = undefined;
  showProposal();
  assistantError('');
  announce('Demo ' + sections[page].singular + ' created. Open ' + sections[page].title + ' to view it.');
}

function render() {
  const hash = location.hash.slice(1);
  const page = hash === 'assistant' || Object.hasOwn(sections, hash) ? hash : 'overview';
  if (page === current) return;
  if (proposalTimer !== undefined) {
    clearTimeout(proposalTimer);
    proposalTimer = undefined;
  }
  current = page;
  announce('');
  document.querySelectorAll('[data-page]').forEach(link => {
    if (link.dataset.page === page) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.title = 'Flowentra · ' + (sections[page]?.title ?? (page === 'assistant' ? 'AI proposal demo' : 'Overview'));
  if (page === 'overview') {
    screen.innerHTML = overview();
  } else if (page === 'assistant') {
    screen.innerHTML = assistantPage();
    document.querySelector('#assistant-form').addEventListener('submit', prepareProposal);
    showProposal();
  } else {
    screen.innerHTML = sectionPage(page);
    showRecords();
  }
}

form.addEventListener('submit', saveEditor);
dialog.addEventListener('close', () => {
  if (!dialog.open) document.querySelector('#fields').replaceChildren();
});
form.addEventListener('input', event => {
  if (event.target.matches('[aria-invalid="true"]')) clearFormIssue(form);
});
form.addEventListener('click', event => {
  if (event.target.closest('[data-close]')) dialog.close();
});
screen.addEventListener('input', event => {
  if (event.target.id === 'search') {
    filters.clients = event.target.value;
    showRecords();
  }
  if (event.target.matches('[aria-invalid="true"]')) clearFormIssue(event.target.form);
});
screen.addEventListener('change', event => {
  if (event.target.id === 'record-filter') {
    filters[current] = event.target.value;
    showRecords();
  } else if (event.target.id === 'field-kind') {
    assistantKind = event.target.value;
    proposal = undefined;
    document.querySelector('#assistant-fields').innerHTML = fields(assistantKind, {}, true);
    assistantError('');
    showProposal();
  }
});
screen.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const {edit, complete, cancelBooking} = button.dataset;
  if (button.hasAttribute('data-new')) openEditor(current);
  else if (button.hasAttribute('data-reset-filter')) {
    filters[current] = '';
    const filter = screen.querySelector('#search, #record-filter');
    filter.value = '';
    showRecords();
    filter.focus();
    announce('Showing all ' + (current === 'calendar' ? 'appointments' : current) + '.');
  }
  else if (edit) openEditor(current, records[current].find(entry => entry.id === Number(edit)));
  else if (cancelBooking) openEditor(current, records[current].find(entry => entry.id === Number(cancelBooking)), true);
  else if (complete) {
    records.tasks.find(entry => entry.id === Number(complete)).status = 'done';
    showRecords();
    announce('Demo task marked done.');
  } else if (button.hasAttribute('data-discard')) {
    proposal = undefined;
    showProposal();
    announce('Proposal discarded.');
  } else if (button.hasAttribute('data-confirm-proposal')) confirmProposal();
});
window.addEventListener('hashchange', render);
render();
