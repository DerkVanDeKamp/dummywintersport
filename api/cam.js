// Geeft voor een feratel-webcam het actuele videobestand (mp4) en de stilstaande foto terug.
// De app speelt die zelf af in een <video muted playsinline>, zodat een cam op de telefoon
// vanzelf start en in de app blijft (de speler van feratel start op mobiel niet vanzelf).
// Gebruik: /api/cam?id=5635

const PLAYER = (id) =>
  `https://webtv.feratel.com/webtv/?design=v5&pg=F086D484-6344-4DBD-B5AA-27E1C4A6353C&cam=${id}`;

const unescape = (s) => s.replace(/&amp;/g, "&");

function parse(html) {
  const tag = html.match(/<video\b[^>]*>/i);
  const poster = tag && tag[0].match(/poster="([^"]+)"/i);
  const source = html.match(/<source\s+src="([^"]+\.mp4[^"]*)"/i);
  if (!source) throw new Error("geen video gevonden");
  return { video: unescape(source[1]), poster: poster ? unescape(poster[1]) : null };
}

module.exports = async (req, res) => {
  const id = String(req.query.id || "");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (!/^\d{1,7}$/.test(id)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: "ongeldige cam" }));
    return;
  }
  try {
    const r = await fetch(PLAYER(id), { headers: { "User-Agent": "WintersportMayrhofen/1.0", Accept: "text/html" } });
    if (!r.ok) throw new Error(`feratel gaf ${r.status}`);
    const data = parse(await r.text());
    // feratel maakt ongeveer elke 10 minuten een nieuwe opname.
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.end(JSON.stringify({ id, player: PLAYER(id), ...data }));
  } catch (e) {
    res.statusCode = 502;
    res.end(JSON.stringify({ error: e.message, player: PLAYER(id) }));
  }
};

module.exports.parse = parse;
