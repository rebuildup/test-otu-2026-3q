const o=document.getElementById('o');
const marks=[];
function mark(k){marks.push([k,performance.now()]);}
mark('start');
const src=document.createElement('script');
src.src='./main.js';
document.body.appendChild(src);
