/* LaunchBounty core — DupShield TF-IDF similarity + shared helpers.
   UMD: works in the browser (window.LaunchBountyCore) and in Node (require).
   No dependencies. No network calls. No wallet, no signing. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LaunchBountyCore = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STOPWORDS = new Set(('a,an,the,and,or,of,to,in,on,for,with,by,at,from,as,is,are,was,were,be,been,it,its,this,that,these,those,not,no,can,could,should,would,will,shall,may,might,do,does,did,have,has,had,if,then,than,when,while,after,before,into,over,under,about,between,through,per,via,etc,more,most,other,others,some,any,all,each,one,two,also,only,even,just,still,already,now,then,there,here,what,which,who,whom,whose,how,why,i,you,he,she,we,they,his,her,their,our,your,my,me,him,us,them,but,so,such,very,too,own,same,get,got,make,made,take,let,see,use,used,using,allow,allows,allowed,attacker,attack,exploit,vulnerability,bug,finding,report,protocol,contract,project,program,function,issue,check,state,value,values,amount,user,users,system,code,call,called,lets,let,via,upon,within,without,across,around,among,against,throughout,toward,towards,despite,although,though,however,therefore,thus,hence,although,per,via,etc'.split(',')));

  function tokenize(text) {
    if (!text) return [];
    return String(text).toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(function (w) { return w.length > 1 && !STOPWORDS.has(w); });
  }

  function termFreq(tokens) {
    var tf = {};
    tokens.forEach(function (t) { tf[t] = (tf[t] || 0) + 1; });
    var total = tokens.length || 1;
    Object.keys(tf).forEach(function (k) { tf[k] = tf[k] / total; });
    return tf;
  }

  // Build a TF-IDF model from documents: [{id, text}]
  function buildModel(docs) {
    var df = {};
    var docTf = docs.map(function (d) {
      var tf = termFreq(tokenize(d.text));
      Object.keys(tf).forEach(function (t) { df[t] = (df[t] || 0) + 1; });
      return { id: d.id, tf: tf };
    });
    var n = docs.length || 1;
    var idf = {};
    Object.keys(df).forEach(function (t) { idf[t] = Math.log(n / df[t]) + 1; });
    return { docs: docTf, idf: idf, n: n };
  }

  function vectorize(tf, idf) {
    var vec = {};
    Object.keys(tf).forEach(function (t) {
      if (idf[t]) vec[t] = tf[t] * idf[t];
    });
    return vec;
  }

  function cosine(a, b) {
    var dot = 0, na = 0, nb = 0, k;
    for (k in a) { na += a[k] * a[k]; if (b[k]) dot += a[k] * b[k]; }
    for (k in b) { nb += b[k] * b[k]; }
    if (!na || !nb) return 0;
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
  }

  // Rank documents by similarity to a query string. Returns [{id, score}] sorted desc.
  function rank(model, queryText, topN) {
    var qvec = vectorize(termFreq(tokenize(queryText)), model.idf);
    var scored = model.docs.map(function (d) {
      return { id: d.id, score: cosine(qvec, vectorize(d.tf, model.idf)) };
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, topN || 5);
  }

  var THRESHOLDS = { red: 0.55, yellow: 0.30 };

  function verdictFor(score) {
    if (score >= THRESHOLDS.red) return 'red';
    if (score >= THRESHOLDS.yellow) return 'yellow';
    return 'green';
  }

  function verdictLabel(v) {
    return { red: 'Likely duplicate', yellow: 'Partial overlap', green: 'No similar finding' }[v] || v;
  }

  function isValidSolanaAddress(addr) {
    if (typeof addr !== 'string') return false;
    if (addr.length < 32 || addr.length > 44) return false;
    return /^[1-9A-HJ-NP-Za-km-z]+$/.test(addr);
  }

  function shortAddress(addr) {
    if (!addr || addr.length < 12) return addr || '';
    return addr.slice(0, 6) + '...' + addr.slice(-4);
  }

  function formatUsd(n) {
    return '$' + Number(n).toLocaleString('en-US');
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  return {
    tokenize: tokenize,
    buildModel: buildModel,
    rank: rank,
    verdictFor: verdictFor,
    verdictLabel: verdictLabel,
    thresholds: THRESHOLDS,
    isValidSolanaAddress: isValidSolanaAddress,
    shortAddress: shortAddress,
    formatUsd: formatUsd,
    escapeHtml: escapeHtml
  };
}));
