// =====================================================
// トレロクローン 画面モック
// 画面設計（docs/screens.md）の操作を、保存なしで再現する。
// ページを読み込み直すと、最初のサンプルデータに戻る。
// =====================================================

// ----- 優先順位の決まり -----
// rank：並び替えるときの順番（小さいほうが上）。設定なしは一番下
const PRIORITIES = {
  high:   { label: '高', rank: 0 },
  medium: { label: '中', rank: 1 },
  low:    { label: '低', rank: 2 },
};
const NO_PRIORITY_RANK = 3;

// 今日から n 日後の日付を "2026-12-10" の形で返す（サンプルデータ用）
function daysFromToday(n) {
  const date = new Date();
  date.setDate(date.getDate() + n);
  return toDateString(date);
}

// Date を "2026-12-10" の形の文字にする
function toDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// ----- データ（メモリ上だけに持つ） -----
// lists：リストの配列。リストの中に cards（カードの配列）を持つ
// カード：text（文字）、priority（'high' / 'medium' / 'low' / null）、due（期限 "2026-12-10" / null）
let lists = [
  { id: 'list-1', name: 'やること', cards: [
    { id: 'card-1', text: '買い物に行く',     priority: 'low',    due: daysFromToday(3) },
    { id: 'card-2', text: 'レポートを書く',   priority: 'high',   due: daysFromToday(1) },
    { id: 'card-3', text: '本を返す',         priority: null,     due: daysFromToday(-1) },
    { id: 'card-4', text: '部屋の掃除',       priority: 'medium', due: null },
  ] },
  { id: 'list-2', name: '作業中', cards: [
    { id: 'card-5', text: 'アプリを作る',     priority: 'high',   due: daysFromToday(7) },
  ] },
  { id: 'list-3', name: '完了', cards: [
    { id: 'card-6', text: '計画を立てる',     priority: null,     due: null },
  ] },
];

// 新しい id を作るための番号
let nextId = 7;
function newId(prefix) {
  return prefix + '-' + nextId++;
}

// ----- 画面の状態 -----
// いま開いている入力欄（同時に開けるのは1つだけ）
//   null                         … 通常
//   { type: 'card', listId }     … カードの入力中
//   { type: 'list' }             … リストの入力中
//   { type: 'rename', listId }   … リスト名の編集中
let openForm = null;

// ドラッグ中のカードの id と、手をはなしたときに入る位置
let draggingCardId = null;
let dropIndex = 0;

// 削除の確認ダイアログで消そうとしているリストの id
let deletingListId = null;

// カードの編集ダイアログで編集しているカードの id
let editingCardId = null;

// ----- よく使う部品 -----
const board = document.getElementById('board');
const confirmDialog = document.getElementById('confirm-dialog');
const cardDialog = document.getElementById('card-dialog');
const cardForm = document.getElementById('card-form');

// ドラッグ中に「ここに入ります」を示す線（1本を使い回す）
const dropIndicator = el('div', 'drop-indicator');

// タグ名・クラス名・文字を指定して要素を作る小さな関数
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function findList(listId) {
  return lists.find((list) => list.id === listId);
}

function findListOfCard(cardId) {
  return lists.find((list) => list.cards.some((card) => card.id === cardId));
}

function findCard(cardId) {
  const list = findListOfCard(cardId);
  return list ? list.cards.find((card) => card.id === cardId) : null;
}

// =====================================================
// 描画：データから画面を作り直す
// =====================================================
function render() {
  board.innerHTML = '';

  lists.forEach((list) => {
    board.appendChild(renderList(list));
  });

  // 一番右に「＋ リストを追加」（または入力欄）
  if (openForm && openForm.type === 'list') {
    board.appendChild(renderAddForm({
      className: 'add-form add-list-form',
      placeholder: 'リストの名前を入力',
      onSubmit: addList,
    }));
  } else {
    const addListBtn = el('button', 'add-list', '＋ リストを追加');
    addListBtn.addEventListener('click', () => openFormAndRender({ type: 'list' }));
    board.appendChild(addListBtn);
  }

  // 開いた入力欄にカーソルを入れる
  const input = board.querySelector('[data-autofocus]');
  if (input) {
    input.focus();
    input.select();
  }
}

// リスト1つ分を作る
function renderList(list) {
  const section = el('section', 'list');
  section.dataset.listId = list.id;

  // --- タイトル部分（タイトル・並び替え・×） ---
  const header = el('div', 'list-header');
  if (openForm && openForm.type === 'rename' && openForm.listId === list.id) {
    header.appendChild(renderTitleInput(list));
  } else {
    header.appendChild(renderTitle(list));
  }

  const sortBtn = el('button', 'icon-btn sort-btn', '⇅');
  sortBtn.title = 'カードを並び替え';
  sortBtn.addEventListener('click', () => toggleSortMenu(header, list.id));
  header.appendChild(sortBtn);

  const deleteBtn = el('button', 'icon-btn delete-btn', '×');
  deleteBtn.title = 'リストを削除';
  deleteBtn.addEventListener('click', () => askDeleteList(list.id));
  header.appendChild(deleteBtn);
  section.appendChild(header);

  // --- カード ---
  const cards = el('div', 'cards');
  list.cards.forEach((card) => cards.appendChild(renderCard(card, list.id)));
  section.appendChild(cards);

  // --- 「＋ カードを追加」 ---
  if (openForm && openForm.type === 'card' && openForm.listId === list.id) {
    section.appendChild(renderAddForm({
      className: 'add-form',
      placeholder: 'カードの内容を入力',
      onSubmit: (text) => addCard(list.id, text),
    }));
  } else {
    const addCardBtn = el('button', 'add-card', '＋ カードを追加');
    addCardBtn.addEventListener('click', () => openFormAndRender({ type: 'card', listId: list.id }));
    section.appendChild(addCardBtn);
  }

  // --- ドロップ先としての動き ---
  setupDropTarget(section, cards, list.id);

  return section;
}

// リストのタイトル（クリックで名前の編集を始める）
function renderTitle(list) {
  const title = el('h2', 'list-title', list.name);
  title.title = 'クリックで名前を変更';
  title.addEventListener('click', () => openFormAndRender({ type: 'rename', listId: list.id }));
  return title;
}

// カード1枚分を作る
function renderCard(card, listId) {
  const div = el('div', 'card');
  div.draggable = true;
  div.dataset.cardId = card.id;
  div.title = 'クリックで編集・ドラッグで移動';

  // 1行目：文字と×
  const top = el('div', 'card-top');
  top.appendChild(el('span', 'card-text', card.text));
  const deleteBtn = el('button', 'icon-btn delete-btn', '×');
  deleteBtn.title = 'カードを削除';
  deleteBtn.addEventListener('click', (event) => {
    event.stopPropagation(); // カードのクリック（編集）を動かさない
    deleteCard(listId, card.id);
  });
  top.appendChild(deleteBtn);
  div.appendChild(top);

  // 2行目：優先順位と期限の印（どちらもなければ出さない）
  const badges = renderBadges(card);
  if (badges) div.appendChild(badges);

  // クリックで編集ダイアログを開く
  div.addEventListener('click', () => openCardDialog(card.id));

  // つかんだとき：半透明にする
  div.addEventListener('dragstart', (event) => {
    draggingCardId = card.id;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.id);
    div.classList.add('dragging');
  });
  // はなしたとき（どこでも）：見た目を元に戻す
  div.addEventListener('dragend', clearDragState);

  return div;
}

// 優先順位と期限の印
function renderBadges(card) {
  if (!card.priority && !card.due) return null;
  const badges = el('div', 'card-badges');

  if (card.priority) {
    const p = el('span', 'badge priority-' + card.priority, PRIORITIES[card.priority].label);
    p.title = '優先順位：' + PRIORITIES[card.priority].label;
    badges.appendChild(p);
  }

  if (card.due) {
    const today = toDateString(new Date());
    const [, m, d] = card.due.split('-');
    let className = 'badge due';
    let text = `期限 ${Number(m)}/${Number(d)}`;
    if (card.due < today) {
      className += ' overdue';   // 期限切れ
      text += '（過ぎています）';
    } else if (card.due === today) {
      className += ' due-today'; // 今日まで
      text += '（今日）';
    }
    badges.appendChild(el('span', className, text));
  }

  return badges;
}

// 入力欄＋「追加」ボタン（カード・リスト共通）
function renderAddForm({ className, placeholder, onSubmit }) {
  const form = el('form', className);
  const input = el('input');
  input.type = 'text';
  input.placeholder = placeholder;
  input.name = 'text';
  input.dataset.autofocus = '';

  const buttons = el('div', 'add-form-buttons');
  const submitBtn = el('button', 'btn-primary', '追加');
  submitBtn.type = 'submit';
  buttons.appendChild(submitBtn);
  buttons.appendChild(el('span', 'hint', 'Esc で閉じる'));

  form.appendChild(input);
  form.appendChild(buttons);

  // Enter または「追加」で作る
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (text === '') {
      input.focus(); // 空のときは作らない
      return;
    }
    onSubmit(text);
  });
  // Esc で閉じる
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeFormAndRender();
  });

  return form;
}

// リスト名を書き換える入力欄
function renderTitleInput(list) {
  const input = el('input', 'list-title-input');
  input.type = 'text';
  input.value = list.name;
  input.name = 'list-name';
  input.dataset.autofocus = '';

  // 決定・取り消しが2回動かないようにする目印
  let done = false;
  function finish(save) {
    if (done) return;
    done = true;
    const name = input.value.trim();
    if (save && name !== '') list.name = name; // 空なら元の名前のまま
    openForm = null;

    // ボード全体は描き直さず、入力欄だけをタイトルに戻す。
    // 全体を描き直すと、外をクリックしたときに押したボタンが作り直されて
    // そのクリックが届かなくなるため。
    if (input.isConnected) input.replaceWith(renderTitle(list));
  }

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') finish(true);   // Enter で決定
    if (event.key === 'Escape') finish(false); // Esc で取り消し
  });
  input.addEventListener('blur', () => finish(true)); // 外をクリックで決定

  return input;
}

// =====================================================
// 操作
// =====================================================
function openFormAndRender(form) {
  openForm = form;
  render();
}

function closeFormAndRender() {
  openForm = null;
  render();
}

// UC-02 カードを追加する（一番下に追加。続けて入力できるよう欄は開いたまま）
function addCard(listId, text) {
  findList(listId).cards.push({ id: newId('card'), text, priority: null, due: null });
  render();
}

// UC-03 カードを削除する（確認なし）
function deleteCard(listId, cardId) {
  const list = findList(listId);
  list.cards = list.cards.filter((card) => card.id !== cardId);
  render();
}

// UC-05 リストを追加する（一番右に追加）
function addList(name) {
  lists.push({ id: newId('list'), name, cards: [] });
  render();
}

// UC-07 リストを削除する：まず確認ダイアログを出す
function askDeleteList(listId) {
  deletingListId = listId;
  confirmDialog.showModal();
}

document.getElementById('confirm-ok').addEventListener('click', () => {
  lists = lists.filter((list) => list.id !== deletingListId);
  if (openForm && openForm.listId === deletingListId) openForm = null;
  deletingListId = null;
  confirmDialog.close();
  render();
});

document.getElementById('confirm-cancel').addEventListener('click', () => {
  deletingListId = null;
  confirmDialog.close();
});

// =====================================================
// UC-08 カードを編集する（文字・優先順位・期限）
// =====================================================
function openCardDialog(cardId) {
  const card = findCard(cardId);
  if (!card) return;
  editingCardId = cardId;
  cardForm.elements.text.value = card.text;
  cardForm.elements.priority.value = card.priority || '';
  cardForm.elements.due.value = card.due || '';
  cardDialog.showModal();
  cardForm.elements.text.focus();
}

// 「保存」または Enter
cardForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const card = findCard(editingCardId);
  const text = cardForm.elements.text.value.trim();
  if (!card) return cardDialog.close();
  if (text === '') {
    cardForm.elements.text.focus(); // 文字が空なら保存しない
    return;
  }
  card.text = text;
  card.priority = cardForm.elements.priority.value || null;
  card.due = cardForm.elements.due.value || null;
  cardDialog.close();
  render();
});

// 「キャンセル」（Esc でも閉じる）
document.getElementById('card-cancel').addEventListener('click', () => cardDialog.close());
cardDialog.addEventListener('close', () => { editingCardId = null; });

// =====================================================
// UC-09 カードを並び替える（優先順位順・期限順）
// =====================================================
function priorityRank(card) {
  return card.priority ? PRIORITIES[card.priority].rank : NO_PRIORITY_RANK;
}

// 期限の比べ方：早いほうが上、期限なしは一番下
function compareDue(a, b) {
  if (a.due === b.due) return 0;
  if (!a.due) return 1;
  if (!b.due) return -1;
  return a.due < b.due ? -1 : 1;
}

// 優先順位が高い順。同じなら期限が早い順
function compareByPriority(a, b) {
  return (priorityRank(a) - priorityRank(b)) || compareDue(a, b);
}

// 期限が早い順。同じなら優先順位が高い順
function compareByDue(a, b) {
  return compareDue(a, b) || (priorityRank(a) - priorityRank(b));
}

function sortCards(listId, compare) {
  const list = findList(listId);
  list.cards.sort(compare); // 同じ順位どうしは、元の順番のまま
  render();
}

// 並び替えメニュー：開く・閉じる。
// ボード全体は描き直さずにメニューだけを足し引きする
// （リスト名の編集と同じく、ほかのボタンのクリックを邪魔しないため）
function closeSortMenus() {
  document.querySelectorAll('.sort-menu').forEach((menu) => menu.remove());
}

function toggleSortMenu(header, listId) {
  const isOpen = header.querySelector('.sort-menu');
  closeSortMenus();
  if (isOpen) return;

  const menu = el('div', 'sort-menu');
  menu.appendChild(el('div', 'sort-menu-title', '並び替え'));
  [
    { label: '優先順位順（高 → 低）', compare: compareByPriority },
    { label: '期限順（近い → 遠い）',  compare: compareByDue },
  ].forEach(({ label, compare }) => {
    const item = el('button', 'sort-menu-item', label);
    item.addEventListener('click', () => {
      closeSortMenus();
      sortCards(listId, compare);
    });
    menu.appendChild(item);
  });
  header.appendChild(menu);
}

// メニューの外をクリックしたら閉じる
document.addEventListener('click', (event) => {
  if (!event.target.closest('.sort-menu, .sort-btn')) closeSortMenus();
});
// Esc でも閉じる
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeSortMenus();
});

// =====================================================
// UC-04 カードを移動する・入れ替える（ドラッグ＆ドロップ）
// =====================================================
function setupDropTarget(section, cardsBox, listId) {
  // 上に来ている間：入る位置に線を出し、リストに色を付ける
  section.addEventListener('dragover', (event) => {
    if (!draggingCardId) return;
    event.preventDefault(); // これがないとドロップできない
    event.dataTransfer.dropEffect = 'move';
    section.classList.add('drag-over');

    // つかんでいるカード以外を上から見て、マウスより下にある最初のカードの前に入れる
    const others = [...cardsBox.querySelectorAll('.card:not(.dragging)')];
    const before = others.find((card) => {
      const rect = card.getBoundingClientRect();
      return event.clientY < rect.top + rect.height / 2;
    });
    dropIndex = before ? others.indexOf(before) : others.length;
    cardsBox.insertBefore(dropIndicator, before || null);
  });

  // 外に出たとき：色と線を消す（中の部品に移っただけなら消さない）
  section.addEventListener('dragleave', (event) => {
    if (!section.contains(event.relatedTarget)) {
      section.classList.remove('drag-over');
      if (cardsBox.contains(dropIndicator)) dropIndicator.remove();
    }
  });

  // 手をはなしたとき：線の位置へ移す（同じリストの中なら入れ替え）
  section.addEventListener('drop', (event) => {
    event.preventDefault();
    moveCard(draggingCardId, listId, dropIndex);
    clearDragState();
    render();
  });
}

// index：つかんだカードを除いて数えたときの、入る位置（0 なら一番上）
function moveCard(cardId, toListId, index) {
  const fromList = findListOfCard(cardId);
  if (!fromList) return;

  const card = fromList.cards.find((c) => c.id === cardId);
  fromList.cards = fromList.cards.filter((c) => c.id !== cardId);
  findList(toListId).cards.splice(index, 0, card);
}

// リストの外で手をはなしたときも含め、ドラッグの見た目を元に戻す
function clearDragState() {
  draggingCardId = null;
  dropIndicator.remove();
  document.querySelectorAll('.dragging').forEach((node) => node.classList.remove('dragging'));
  document.querySelectorAll('.drag-over').forEach((node) => node.classList.remove('drag-over'));
}

// ----- 最初の表示 -----
render();
