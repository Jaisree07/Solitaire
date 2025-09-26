const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const suits = ['♠','♣','♥','♦'];

let deck = [];
let tableau = [[],[],[],[],[],[],[]]; 
let foundations = [[],[],[],[]]; 
let stock = [];
let waste = [];
let draggedStack = null;
let history = []; 
let moveCount = 0;
let timerInterval = null;
let secondsElapsed = 0;

function getColor(suit){ return (suit==='♠'||suit==='♣')?'black':'red'; }
function rankValue(rank){
  const map={'A':1,'2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9,'10':10,'J':11,'Q':12,'K':13};
  return map[rank];
}

function shuffle(array){
  for(let i=array.length-1;i>0;i--){
    let j=Math.floor(Math.random()*(i+1));
    [array[i],array[j]]=[array[j],array[i]];
  }
  return array;
}

function cloneState() {
  return {
    tableau: tableau.map(col => col.map(card => ({...card}))),
    foundations: foundations.map(f => f.map(card => ({...card}))),
    stock: stock.map(card => ({...card})),
    waste: waste.map(card => ({...card}))
  };
}

function createDeck(){
  deck=[];
  for(let suit of suits){
    for(let rank of ranks){
      deck.push({rank,suit,color:getColor(suit),faceUp:false});
    }
  }
  shuffle(deck);
}

function dealTableau(){
  for(let i=0;i<7;i++){
    tableau[i]=[];
    for(let j=0;j<=i;j++){
      let card=deck.pop();
      if(j===i) card.faceUp=true;
      tableau[i].push(card);
    }
  }
  stock = deck;
}

function renderTableau(){
  const cols = document.querySelectorAll('.column');
  for(let i=0;i<7;i++){
    const col = cols[i];
    col.innerHTML='';
    tableau[i].forEach((card,index)=>{
      const div = document.createElement('div');
      div.classList.add('card',card.faceUp?'face-up':'face-down',card.color);
      if(card.faceUp) {
        div.innerHTML = `<div class="corner top-left">${card.rank}${card.suit}</div>
        <div class="corner bottom-right">${card.rank}${card.suit}</div>`;
      }
      div.style.top = (index*25)+'px';
      div.dataset.pile = i;
      div.dataset.index = index;
      div.draggable = card.faceUp;
      div.addEventListener('dragstart', dragStart);
      col.appendChild(div);
    });
  }
}

function renderStockWaste(){
  const stockDiv = document.getElementById('stock');
  stockDiv.innerHTML = stock.length>0?'Stock':'Empty';
  const wasteDiv = document.getElementById('waste');
  wasteDiv.innerHTML='';
  if(waste.length>0){
    const top = waste[waste.length-1];
    const div = document.createElement('div');
    div.classList.add('card','face-up',top.color);
    div.innerHTML = `
      <span class="corner top-left">${top.rank}${top.suit}</span>
      <span class="corner bottom-right">${top.rank}${top.suit}</span>`;
    div.dataset.source='waste';
    div.dataset.index = waste.length-1;
    div.draggable = true;
    div.addEventListener('dragstart', dragStart);
    wasteDiv.appendChild(div);
  }
}

function renderFoundations(){
  const found = document.querySelectorAll('.foundation');
  for(let i=0;i<4;i++){
    found[i].innerHTML = foundations[i].length>0 
      ? foundations[i][foundations[i].length-1].rank + foundations[i][foundations[i].length-1].suit:'F'+(i+1);
  }
}


function startTimer() {
  clearInterval(timerInterval);
  secondsElapsed = 0;
  timerInterval = setInterval(() => {
    secondsElapsed++;
    const minutes = String(Math.floor(secondsElapsed / 60)).padStart(2,'0');
    const seconds = String(secondsElapsed % 60).padStart(2,'0');
    document.getElementById('timer').textContent = `Time: ${minutes}:${seconds}`;
  }, 1000);
}

function stopTimer() {
  clearInterval(timerInterval);
}
function resetTimer() {
  clearInterval(timerInterval);
  secondsElapsed = 0;
  document.getElementById('timer').textContent = "Time: 00:00";
}


function incrementMoves() {
  moveCount++;
  document.getElementById('moveCounter').textContent = `Moves: ${moveCount}`;
}
function resetMoves() {
  moveCount = 0;
  document.getElementById('moveCounter').textContent = "Moves: 0";
}

function dragStart(e){
  const pileIndex = e.target.dataset.pile;
  const cardIndex = e.target.dataset.index;
  if(e.target.dataset.source === 'waste'){
    draggedStack = [waste[waste.length-1]];
    draggedStack[0].datasetSource = 'waste';
  } else if(pileIndex !== undefined){
    const stack = tableau[pileIndex].slice(cardIndex);
    if(stack.some(c => !c.faceUp)) return;
    draggedStack = stack;
    draggedStack.forEach(c => {
      c.datasetPile = pileIndex;
      c.datasetIndex = cardIndex;
      c.datasetSource='tableau';
    });
  }
}

function dragOver(e){ 
    e.preventDefault(); 
}

function drop(e){
  e.preventDefault();
  if(!draggedStack) return;
  history.push(cloneState()); 

  const targetCol = e.currentTarget;
  let moved = false;

  if(targetCol.classList.contains('column')){
    if(typeof targetCol.dataset.column === 'undefined') return;
    const toPile = parseInt(targetCol.dataset.column);
    if(isNaN(toPile)) return;
    const topCard = tableau[toPile][tableau[toPile].length-1];
    if(tableau[toPile].length===0 && draggedStack[0].rank==='K'){
      moveStackToPile(draggedStack,toPile);
      moved = true;
    } else if(tableau[toPile].length>0 && canPlaceOn(draggedStack[0],topCard)){
      moveStackToPile(draggedStack,toPile);
      moved = true;
    }
  } else if(targetCol.classList.contains('foundation') && draggedStack.length===1){
    const fIndex = Array.from(document.querySelectorAll('.foundation')).indexOf(targetCol);
    if(canMoveToFoundation(draggedStack[0],fIndex)){
      if(draggedStack[0].datasetSource==='waste'){
        waste.pop();
      } else {
        const fromPile = draggedStack[0].datasetPile;
        tableau[fromPile].splice(draggedStack[0].datasetIndex);
        flipTopCard(fromPile);
      }
      foundations[fIndex].push(draggedStack[0]);
      moved = true;
    }
  }

  draggedStack = null;
  renderTableau();
  renderStockWaste();
  renderFoundations();

  if(moved) incrementMoves();
}

function moveStackToPile(stack,toPile){
  if(stack[0].datasetSource==='waste'){
    waste.pop();
  } else {
    const fromPile = stack[0].datasetPile;
    const idx = stack[0].datasetIndex;
    tableau[fromPile].splice(idx);
    flipTopCard(fromPile);
  }
  tableau[toPile].push(...stack);
}

function canPlaceOn(cardToMove,targetCard){
  return (rankValue(targetCard.rank) === rankValue(cardToMove.rank)+1) && (cardToMove.color!==targetCard.color);
}

function canMoveToFoundation(card,fIndex){
  const foundation = foundations[fIndex];
  if(foundation.length===0) return card.rank==='A';
  const top = foundation[foundation.length-1];
  return card.suit===top.suit && rankValue(card.rank)===rankValue(top.rank)+1;
}

function flipTopCard(pile){
  if(tableau[pile].length>0 && !tableau[pile][tableau[pile].length-1].faceUp){
    tableau[pile][tableau[pile].length-1].faceUp = true;
  }
}

document.querySelectorAll('.column').forEach(col=>{
  col.addEventListener('dragover', dragOver);
  col.addEventListener('drop', drop);
});
document.querySelectorAll('.foundation').forEach(f=>{
  f.addEventListener('dragover', dragOver);
  f.addEventListener('drop', drop);
});
document.getElementById('stock').addEventListener('click', ()=>{
  history.push(cloneState()); 
  if(stock.length>0){
    const card = stock.pop();
    card.faceUp = true;
    waste.push(card);
    incrementMoves();
  } else {
    while(waste.length>0){
      const card = waste.pop();
      card.faceUp = false;
      stock.push(card);
    }
  }
  renderStockWaste();
  renderTableau();
});
document.getElementById('undoBtn').addEventListener('click', undoMove);

document.getElementById('startBtn').addEventListener('click', () => {
  history = []; 
  resetMoves();
  resetTimer();
  startTimer();
  initGame();  
});

document.getElementById('endBtn').addEventListener('click', () => {
  history = [];
  tableau = [[],[],[],[],[],[],[]];
  foundations = [[],[],[],[]];
  stock = [];
  waste = [];
  stopTimer();
  resetTimer();
  resetMoves();
  renderTableau();
  renderStockWaste();
  renderFoundations();
 document.getElementById('popup').style.display = 'flex';
});
document.getElementById('closePopup').addEventListener('click', () => {
  document.getElementById('popup').style.display = 'none';});


function undoMove() {
  if(history.length === 0) return;
  const prev = history.pop();
  tableau = prev.tableau;
  foundations = prev.foundations;
  stock = prev.stock;
  waste = prev.waste;
  renderTableau();
  renderStockWaste();
  renderFoundations();
  if(moveCount > 0) {
    moveCount--;
    document.getElementById('moveCounter').textContent = `Moves: ${moveCount}`;
  }
}

function initGame(){
  createDeck();
  dealTableau();
  renderTableau();
  renderStockWaste();
  renderFoundations();
}
initGame();

