/* Following the shield from outside the site: a calendar, a news feed, and a box other sites can show. */
(function () {
  'use strict';
  var A = window.ShieldApp, S = A.S, esc = A.esc, nm = A.nm, date = A.date, el = A.el;
  var SITE = 'https://patrickrosecode.github.io/raeburn-shield/';
  var KIND = { sure: 'Shield match', 'if': 'Shield match if the holders still hold it', could: 'Could be a shield match' };

  A.feature('calendar', 'Calendar', 'Coming shield matches in your phone’s calendar, kept up to date.', 'Stay up to date', 'calendar');
  A.page('calendar', 'calendar', function (g) {
    var h = A.H[g].holder, up = S.upcoming(h, A.F[g]), file = 'shield-' + g + '.ics', url = SITE + file;
    A.wrapPage(A.head('Calendar', 'Add every coming match that is, or could become, a ' + A.SHIELDS[g].name + ' match to your calendar. The calendar updates itself after each result.') +
      '<p class="cardbtns"><a class="btn" href="' + url.replace(/^https/, 'webcal') + '">Subscribe on this device</a><a class="btn quiet" href="' + file + '" download>Download the file</a><button class="btn quiet" type="button" id="ccopy">Copy the calendar address</button></p><p class="soft small" id="cmsg" role="status">To add it to Google Calendar, choose “From URL” and paste: ' + esc(url) + '</p>' +
      '<section><h2>What’s in it</h2>' + (up.length ? '<div class="scroll"><table><thead><tr><th>Date</th><th>Match</th><th>The shield</th><th>Competition and ground</th></tr></thead><tbody>' + up.map(function (x) { var f = x.f; return '<tr><td class="date">' + date(f.date, 'short') + '</td><td>' + esc(nm(f.home)) + ' v ' + esc(nm(f.away)) + '</td><td>' + (x.kind === 'sure' ? '<b>' + KIND.sure + '</b>' : x.kind === 'if' ? 'If ' + esc(nm(h)) + ' still hold it' : '<span class="soft">' + KIND.could + '</span>') + '</td><td class="soft">' + esc(f.comp) + (f.venue ? ', ' + esc(f.venue) : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p>No fixtures listed yet.</p>') + '</section>');
    el('ccopy').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { el('cmsg').textContent = 'Copied: ' + url; }, function () { el('cmsg').textContent = url; }); };
    return 'Calendar';
  });

  A.feature('alerts', 'Alerts', 'A news feed with an entry each time the shield changes hands.', 'Stay up to date', 'alerts');
  A.page('alerts', 'alerts', function (g) {
    var url = SITE + 'feed-' + g + '.xml', R = A.H[g].reigns.slice(-10).reverse();
    A.wrapPage(A.head('Alerts', 'Get told when the ' + A.SHIELDS[g].name + ' changes hands. Add this feed to a news reader app (such as Feedly, Inoreader or NetNewsWire) and it shows each new holder within a few hours of the final whistle.') +
      '<p class="cardbtns"><a class="btn" href="feed-' + g + '.xml">Open the feed</a><button class="btn quiet" type="button" id="acopy">Copy the feed address</button></p><p class="soft small" id="amsg" role="status">' + esc(url) + '</p>' +
      '<section><h2>The latest entries</h2><ol class="handlist">' + R.filter(function (r) { return r.won; }).map(function (r) { return '<li style="' + A.vars(r.team) + '"><b>' + esc(nm(r.team)) + ' took the shield</b> from ' + esc(nm(r.beat)) + ', ' + A.mlink(g, r.won, date(r.won.date)) + '</li>'; }).join('') + '</ol></section>');
    el('acopy').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { el('amsg').textContent = 'Copied: ' + url; }, function () { el('amsg').textContent = url; }); };
    return 'Alerts';
  });

  A.feature('embed', 'Current-holder box', 'A small box for other websites, such as the official one, that always shows today’s holder.', 'Stay up to date', 'embed');
  A.page('embed', 'embed', function (g, args) {
    var which = ['m', 'w', 'both'].indexOf(args[0]) > -1 ? args[0] : g, h = which === 'both' ? 350 : 175, code = '<iframe src="' + SITE + 'box.html?g=' + which + '" title="Raeburn Shield holder" width="360" height="' + h + '" style="border:0;max-width:100%"></iframe>';
    A.wrapPage(A.head('Current-holder box', 'A small box any website can show. It always shows today’s holder and their next match, and links back here for the full history. Nothing on the other site needs changing after it’s added.') +
      '<div class="chips" role="group" aria-label="Which shield">' + [['m', 'Raeburn Shield'], ['w', 'Utrecht Shield'], ['both', 'Both']].map(function (x) { return '<a href="#/' + g + '/embed/' + x[0] + '"' + (x[0] === which ? ' aria-current="true"' : '') + '>' + x[1] + '</a>'; }).join('') + '</div>' +
      '<div class="embedpreview"><iframe src="box.html?g=' + which + '" title="Preview of the box" width="360" height="' + h + '"></iframe></div>' +
      '<h2>The code to paste</h2><textarea class="field code" id="ecode" rows="3" readonly>' + esc(code) + '</textarea><p class="cardbtns"><button class="btn" type="button" id="ecopy">Copy the code</button></p><p class="soft small" id="emsg" role="status"></p>');
    el('ecopy').onclick = function () { el('ecode').select(); (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(function () { el('emsg').textContent = 'Copied.'; }, function () { el('emsg').textContent = 'Select the code above and copy it.'; }); };
    return 'Current-holder box';
  });
})();
