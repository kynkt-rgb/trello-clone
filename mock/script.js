// =====================================================
// トレロクローン 画面モック
// 画面設計（docs/screens.md）の操作を、保存なしで再現する。
// ページを読み込み直すと、最初のサンプルデータに戻る。
// =====================================================

// ----- データ（メモリ上だけに持つ） -----
// lists：リストの配列。リストの中に cards（カードの配列）を持つ
let lists = [
  { id: 'list-1', name: 'やること', cards: [
    { id: 'card-1', text: '買い物に行く' },
    { id: 'card-2', text: 'レポートを書く' },
  ] },
  { id: 'list-2', name: '作業中', cards: [
    { id: 'card-3', text: 'アプリを作る' },
  ] },
  { id: 'list-3', name: '完了', cards: [
    { id: 'card-4', text: '計画を立てる' },
  ] },
];

// 新しい id を作るための番号
let nextId = 5;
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

// ドラッグ中のカードの id
let draggingCardId = null;

// 削除の確認ダイアログで消そうとしているリストの id
let deletingListId = null;

// ----- よく使う部品 -----
const board = document.getElementById('board');
const dialog = document.getElementById('confirm-dialog');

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

  // --- タイトル部分（部品 No.3・No.4） ---
  const header = el('div', 'list-header');
  if (openForm && openForm.type === 'rename' && openForm.listId === list.id) {
    header.appendChild(renderTitleInput(list));
  } else {
    header.appendChild(renderTitle(list));
  }
  const deleteBtn = el('button', 'delete-btn', '×');
  deleteBtn.title = 'リストを削除';
  deleteBtn.addEventListener('click', () => askDeleteList(list.id));
  header.appendChild(deleteBtn);
  section.appendChild(header);

  // --- カード（部品 No.5・No.6） ---
  const cards = el('div', 'cards');
  list.cards.forEach((card) => cards.appendChild(renderCard(card, list.id)));
  section.appendChild(cards);

  // --- 「＋ カードを追加」（部品 No.7） ---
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
  setupDropTarget(section, list.id);

  return section;
}

// カード1枚分を作る
function renderCard(card, listId) {
  const div = el('div', 'card');
  div.draggable = true;
  div.dataset.cardId = card.id;

  div.appendChild(el('span', 'card-text', card.text));

  const deleteBtn = el('button', 'delete-btn', '×');
  deleteBtn.title = 'カードを削除';
  deleteBtn.addEventListener('click', () => deleteCard(listId, card.id));
  div.appendChild(deleteBtn);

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

// リストのタイトル（クリックで名前の編集を始める）
function renderTitle(list) {
  const title = el('h2', 'list-title', list.name);
  title.title = 'クリックで名前を変更';
  title.addEventListener('click', () => openFormAndRender({ type: 'rename', listId: list.id }));
  return title;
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
  findList(listId).cards.push({ id: newId('card'), text });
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
  dialog.showModal();
}

document.getElementById('confirm-ok').addEventListener('click', () => {
  lists = lists.filter((list) => list.id !== deletingListId);
  if (openForm && openForm.listId === deletingListId) openForm = null;
  deletingListId = null;
  dialog.close();
  render();
});

document.getElementById('confirm-cancel').addEventListener('click', () => {
  deletingListId = null;
  dialog.close();
});

// =====================================================
// UC-04 カードを移動する（ドラッグ＆ドロップ）
// =====================================================
function setupDropTarget(section, listId) {
  // 上に来ている間：ドロップできることを示す
  section.addEventListener('dragover', (event) => {
    if (!draggingCardId) return;
    event.preventDefault(); // これがないとドロップできない
    event.dataTransfer.dropEffect = 'move';
    section.classList.add('drag-over');
  });

  // 外に出たとき：色を戻す（中の部品に移っただけなら戻さない）
  section.addEventListener('dragleave', (event) => {
    if (!section.contains(event.relatedTarget)) {
      section.classList.remove('drag-over');
    }
  });

  // 手をはなしたとき：別のリストなら一番下へ移す
  section.addEventListener('drop', (event) => {
    event.preventDefault();
    moveCard(draggingCardId, listId);
    clearDragState();
    render();
  });
}

function moveCard(cardId, toListId) {
  const fromList = lists.find((list) => list.cards.some((card) => card.id === cardId));
  if (!fromList || fromList.id === toListId) return; // 同じリストなら何もしない

  const card = fromList.cards.find((c) => c.id === cardId);
  fromList.cards = fromList.cards.filter((c) => c.id !== cardId);
  findList(toListId).cards.push(card);
}

// リストの外で手をはなしたときも含め、ドラッグの見た目を元に戻す
function clearDragState() {
  draggingCardId = null;
  document.querySelectorAll('.dragging').forEach((node) => node.classList.remove('dragging'));
  document.querySelectorAll('.drag-over').forEach((node) => node.classList.remove('drag-over'));
}

// ----- 最初の表示 -----
render();
