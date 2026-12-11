// Tab frames retain local DOM and scroll while another tab is open. Shared objects use explicit cross-area calls.
const Board = (() => {
  const names = {plan:'Plan',trips:'Trips',easy:'EasyRide',tickets:'Tickets & Travelcards',shop:'Shop & Services',profile:'Profile'};
  const icons = {
    plan:'<path d="M3 4h12M3 8h9M3 12h5M3 16h5"/><circle cx="16" cy="15" r="5"/><path d="M16 12v3l2 1"/>',
    trips:'<path d="M3 18h18m-15 2h12M6 15V7l6-4 6 4v8zM9 9h6m-6 3h1m4 0h1"/>',
    easy:'<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="8" cy="12" r="3"/>',
    tickets:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h4"/>',
    shop:'<path d="M4 9h16v12H4zM2 9l2-6h16l2 6M2 9q2 5 5 0 2 5 5 0 2 5 5 0 3 5 5 0m-12 7 2-2 2 2m-2-2v4"/>',
    profile:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="9" r="3"/><path d="M5 19c2-6 12-6 14 0"/>'
  };
  const sample = Object.freeze({id:'bern-transfer',from:'Biel/Bienne',to:'3604 Thun, Zeltweg 10',start:'13:38',end:'14:56',duration:'1 h 18 min',changes:2,lines:['S3','IC 6','B 1'],date:'Today',fare:23.6});
  const stations = Object.freeze([sample.from,'Bern','Thun',sample.to,'Zürich HB','Basel SBB','Spiez','Brig']);
  const trips = new Map([[sample.id,sample]]);
  const root = document.documentElement;
  const defaults = {location:false,notifications:false,account:false,halfFare:false,stepFree:false,theme:root.dataset.appearance || 'light',payment:'none',confirm:true,biometric:false};
  const state = {saved:new Set(),tickets:[],preferences:{...defaults},ride:null,sampleCompanionSaved:false};
  const roots = new Map();
  let active;
  const $ = id => document.getElementById(id);
  const words = text => String(text).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const note = text => { $('announcement').textContent=text; };

  function chrome(focus) {
    const item = roots.get(active);
    $('title').textContent=item.title;
    $('back').hidden=!item.back;
    for (const button of $('nav').children) {
      const here=button.dataset.tab===active;
      if (here) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
      button.lastElementChild.hidden=!here;
    }
    if (focus) $('screen').focus({preventScroll:true});
  }
  function register(key, draw) {
    const el=document.createElement('section');
    el.className='pane'; el.hidden=true; el.id=`tab-${key}`;
    $('screen').append(el);
    const item={title:names[key],back:null,scroll:0,el,draw,initialized:false};
    roots.set(key,item);
    return {
      el,
      title(text, back=null) {item.title=text;item.back=back;if(active===key)chrome(false);},
      top() {if(active===key){$('screen').scrollTop=0;$('screen').focus({preventScroll:true});}else item.scroll=0;},
      get active() {return active===key;}
    };
  }
  function go(key, intent) {
    const item=roots.get(key);
    if (!item) return;
    const changed=active!==key;
    if (active && changed) {
      const previous=roots.get(active);
      previous.scroll=$('screen').scrollTop;
      previous.el.hidden=true;
    }
    active=key;
    item.el.hidden=false;
    item.draw(intent,!item.initialized);
    item.initialized=true;
    if (changed && !intent) $('screen').scrollTop=item.scroll;
    chrome(changed);
  }
  function toggleSave(id,on=!state.saved.has(id)) {
    if (!trips.has(id)) return false;
    if (on) state.saved.add(id); else state.saved.delete(id);
    note(on?'Trip saved to Single Trips.':'Trip removed from Single Trips.');
    return on;
  }
  function addTicket(ticket) {
    const receipt={...ticket,id:`sample-receipt-${state.tickets.length+1}`,status:'valid'};
    state.tickets.push(receipt);
    if (receipt.tripId) toggleSave(receipt.tripId,true);
    note('Sample receipt available in Tickets & Travelcards. No payment made.');
    return receipt;
  }
  const appearance = new MutationObserver(() => {
    defaults.theme = state.preferences.theme = root.dataset.appearance;
    const control = root.querySelector('[data-profile-action="toggle:theme"]');
    control?.setAttribute('aria-checked', String(defaults.theme === 'dark'));
  });
  appearance.observe(root, {attributes:true, attributeFilter:['data-appearance']});

  function setPreference(key,value) {
    if (!(key in defaults)) return;
    state.preferences[key]=value;
    if (key === 'theme') {
      root.dataset.appearance=value;
      appearance.takeRecords();
    }
  }
  function clearData() {
    if(state.ride) return false;
    state.saved.clear(); state.tickets.length=0;
    Object.assign(state.preferences,defaults);
    setPreference('theme',defaults.theme);
    for(const item of roots.values()) item.el.dispatchEvent(new Event('board:clear'));
    note('Sample data cleared.');
    return true;
  }
  function start() {
    $('nav').innerHTML=Object.entries(names).map(([id,name])=>`<button type="button" data-tab="${id}" aria-controls="tab-${id}" aria-label="${words(name)}"><span class="nav-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${icons[id]}</svg></span><span class="nav-label" hidden>${id==='tickets'?'Tickets':id==='shop'?'Shop':name}</span></button>`).join('');
    $('nav').addEventListener('click',event=>{const button=event.target.closest('[data-tab]');if(button)go(button.dataset.tab);});
    $('back').addEventListener('click',()=>roots.get(active).back?.());
    go('plan');
  }
  return {register,start,go,state,sample,stations,trips,toggleSave,addTicket,setPreference,clearData,words,note};
})();
