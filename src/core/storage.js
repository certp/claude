/* ---------- storage ---------- */
const LS = {
  get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};
const KEY = (c, m) => `ccprac.v1.${c}.${m}`;

export { LS, KEY };
