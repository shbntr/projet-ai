"use strict";
const fs=require('fs');const vm=require('vm');const assert=require('assert');
const noop=()=>{};const ctxBase={measureText:()=>({width:120})};
const ctx=new Proxy(ctxBase,{get(t,p){return p in t?t[p]:noop;},set(t,p,v){t[p]=v;return true;}});
const elements=new Map();const handlers=new Map();
function el(id){if(!elements.has(id))elements.set(id,{id,textContent:'',innerHTML:'',width:960,height:540,classList:{add:noop,remove:noop,contains:()=>false},addEventListener(t,f){if(!handlers.has(id))handlers.set(id,new Map());handlers.get(id).set(t,f);},getContext:()=>ctx});return elements.get(id);} 
const storage=new Map();
const context={document:{getElementById:el},window:{addEventListener:noop},localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,String(v))},performance:{now:()=>Date.now()},requestAnimationFrame:noop,console,Math,Date};
context.globalThis=context;vm.createContext(context);
let src=fs.readFileSync(require('path').join(__dirname, '..', 'game.js'), 'utf8');
src+=`\nglobalThis.__api={get etat(){return etat;},preparerMiniJeu,gererReparation,get html(){return overlay.innerHTML;},dessiner};`;
vm.runInContext(src,context,{filename:'game.js'});
const api=context.__api;
function ok(c,m){assert.ok(c,m);console.log('OK - '+m);} 
const cmd={id:1,nom:'Test',piece:'RAM',mission:{id:'ram',label:'RAM',symptome:'ram',outils:['tournevis','tapis','bracelet','air','pate','piece'],etapes:['diagnostic','sauvegarde','eteindre','debrancher','bracelet','ouvrir','nettoyer','retirer','pate','installer','fermer','visser','brancher','allumer','verifier']},ordinateur:'tour',patience:40000};
api.etat.stock.RAM=1;api.preparerMiniJeu({commande:cmd,mission:cmd.mission,intervention:null});
const r=()=>api.etat.reparation;const step=()=>r().etapes[r().index];const doA=(a,d={})=>api.gererReparation(a,d);
ok(step()==='diagnostic','diagnostic'); doA('action-simple',{valeur:'diagnostic'});
ok(step()==='sauvegarde','sauvegarde'); doA('action-simple',{valeur:'sauvegarde'});
ok(step()==='eteindre','eteindre'); doA('action-simple',{valeur:'eteindre'});
ok(step()==='debrancher','debrancher'); doA('action-simple',{valeur:'debrancher'});
ok(step()==='bracelet','bracelet'); doA('action-simple',{valeur:'bracelet'});
ok(step()==='ouvrir','ouvrir');
for(const i of [0,1,2,3]){doA('outil',{outil:'tournevis'});doA('vis',{index:String(i)});} ok(r().visBoite===4,'4 vis in box');
doA('capot'); ok(r().capotOuvert===true,'opened');
ok(step()==='nettoyer','nettoyer'); doA('outil',{outil:'air'}); doA('poussiere');doA('poussiere');doA('poussiere');
ok(step()==='retirer','retirer'); doA('ancienne');
ok(step()==='pate','pate'); doA('outil',{outil:'pate'}); doA('pate');
ok(step()==='installer','installer'); doA('outil',{outil:'piece'}); doA('slot');
ok(step()==='fermer','fermer'); doA('capot');
ok(step()==='visser','visser');
for(const i of [0,1,2,3]){doA('outil',{outil:'tournevis'});doA('prendre-vis',{index:String(i)});doA('vis',{index:String(i)});} 
ok(step()==='brancher','brancher'); doA('action-simple',{valeur:'brancher'});
ok(step()==='allumer','allumer'); doA('power');
ok(step()==='verifier','verifier'); doA('action-simple',{valeur:'verifier'});
ok(api.etat.reparation===null,'done'); api.dessiner(); console.log('PASS');
