import { lineup, splitItems, parseItems, rosterFor } from './match.js';

export function mountEditor(getRoster, onApply) {
  const dialog = document.querySelector('#editor');
  const input = dialog.querySelector('#items');
  const error = dialog.querySelector('#error');
  const count = dialog.querySelector('#count');
  const apply = dialog.querySelector('#apply');

  function validate() {
    const text = input.value;
    count.value = splitItems(text).length + ' / 8';
    try {
      const names = parseItems(text);
      error.textContent = '';
      apply.disabled = false;
      return names;
    } catch (e) {
      error.textContent = e.message;
      apply.disabled = true;
    }
  }
  function load(entries) {
    input.value = entries.map(([, name]) => name).join('\n');
    validate();
    input.focus();
    input.select();
  }
  document.querySelector('#edit').addEventListener('click', () => {
    dialog.showModal();
    load(getRoster());
  });
  input.addEventListener('input', validate);
  dialog.querySelector('#clear').addEventListener('click', () => load([]));
  dialog.querySelector('#example').addEventListener('click', () => load(lineup));
  dialog.querySelector('#cancel').addEventListener('click', () => dialog.close());
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const names = validate();
    if (!names) return;
    onApply(rosterFor(names));
    dialog.close();
  });
}
