const widget = 'https://widgets-v7.birdeye.com/api/widgets?bid=161763138133524&wno=8&seoEnabled=false';

export async function onRequestGet() {
  try {
    const response = await fetch(widget, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Review widget unavailable');
    const html = await response.text();
    const payload = html.match(/<script\b[^>]*\bid="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
    const records = JSON.parse(payload).props.pageProps.reviewsData.reviews;
    const reviews = records.filter(r => r.sourceName === 'Google' &&
      [4, 5].includes(r.rating) && r.comment?.trim() && r.reviewer?.name?.trim())
      .map(r => ({ name: r.reviewer.name, rating: r.rating, text: r.comment,
        date: (r.reviewDate || '').split(' at ')[0].replace(/,(?=\d)/, ', ') }));
    return Response.json(reviews, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json([], { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
