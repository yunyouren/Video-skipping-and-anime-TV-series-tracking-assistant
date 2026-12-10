const test = require('node:test');
const assert = require('node:assert/strict');
const { env, favorite, video, Element } = require('./browser-stubs.cjs');

async function collectionPlayer(initial = {}) {
    const h1 = new Element(); h1.textContent = '【简中】宝可梦地平线 第138话 剧情标题';
    const link = new Element('a'); link.href = '//space.bilibili.com/435684728/channel/collectiondetail?sid=5892471';
    link.textContent = '【熟肉】宝可梦地平线';
    const next = new Element(); next.title = '【简中】宝可梦地平线 第139话 下一话';
    const root = new Element(); root.querySelectorAll = () => [next]; link.closest = () => root;
    const v = video(100);
    const e = env({ initial, videos: [v], url: 'https://www.bilibili.com/video/BV1ixVa6QEZP/',
        selectors: { '.video-pod__header a[href*="collectiondetail?"]': link, h1 } });
    await e.boot('content.js');
    let info; e.dispatch({ action: 'getNiceTitle' }, {}, x => info = x);
    return { e, v, h1, next, info };
}

async function periodPlayer(title, labels, url = 'https://www.bilibili.com/video/BV1HWxq6kECj/', initial = {}) {
    const h1 = new Element(); h1.title = title; h1.textContent = title;
    const link = new Element('a'); link.href = '//space.bilibili.com/43202722/channel/collectiondetail?sid=9155944';
    link.textContent = '磁集成LLC';
    const entries = labels.map(label => { const node = new Element(); node.title = label; return node; });
    const root = new Element(); root.querySelectorAll = () => entries; link.closest = () => root;
    const v = video(100);
    const e = env({ initial, title: `${title}_哔哩哔哩_bilibili`, videos: [v], url,
        selectors: { '.video-pod__header a[href*="collectiondetail?"]': link, h1, '.video-title': h1 } });
    await e.boot('content.js');
    let info; e.dispatch({ action: 'getNiceTitle' }, {}, result => info = result);
    return { e, v, entries, info };
}

test('numbered Bilibili course uses its own series inside a mixed collection', async () => {
    const first = 'AI 时代的电源 DSP 课 第0期｜课程介绍';
    const fourth = 'AI时代的电源DSP课 第04期｜零警告，三个坑：让ePWM自己发波';
    const labels = [first, '其他教程 第05期｜实验', fourth, 'AI时代的电源DSP课 第05期｜上下文管理'];
    const { e, v, entries, info } = await periodPlayer(fourth, labels);
    assert.equal(info.series, 'AI时代的电源DSP课');
    assert.equal(info.episode, '第04期');
    const earlier = await periodPlayer(first, labels, 'https://www.bilibili.com/video/BV1Q6ni6VENc/');
    assert.equal(earlier.info.collectionId, info.collectionId);
    assert.notEqual(info.collectionId, 'bilibili:collection:9155944');

    e.bus.top = e;
    const popup = env({ html: 'popup.html', bus: e.bus }); await popup.boot('popup.js');
    popup.el('addFavBtn').click(); await popup.flush();
    await e.tick(v); await e.tick(v, 2500);
    const saved = e.bus.data.favorites[info.series];
    assert.equal(saved.episode, '第04期');
    assert.deepEqual(Array.from(saved.catalog, entry => entry.number), [0, 4, 5]);
    assert.equal(e.context.SkipperCore.episodeEntries(saved)[1].label, '第04期');

    let reply; e.dispatch({ action: 'clickNext' }, {}, result => reply = result);
    assert.equal(reply.clicked, true);
    assert.equal(entries[1].clicks ?? 0, 0);
    assert.equal(entries[3].clicks, 1);
});

test('an isolated numbered video keeps its own title and explicit episode', async () => {
    const title = '其他教程 第04期｜实验';
    const { info } = await periodPlayer(title, [title, '另一个专题 第05期｜实验']);
    assert.equal(info.series, title);
    assert.equal(info.episode, '第04期');
    assert.equal(info.collectionId, undefined);
});

test('a numbered period exposes a direct Bilibili link before playback starts', async () => {
    const first = 'AI时代的电源DSP课 第04期｜ePWM';
    const second = 'AI时代的电源DSP课 第05期｜寄存器';
    const { e, entries } = await periodPlayer(first, [first, second]);
    const row = new Element(); row['data-key'] = 'BV1hJx167EvY';
    entries[1].closest = () => row;
    e.bus.top = e;
    const popup = env({ html: 'popup.html', bus: e.bus }); await popup.boot('popup.js');
    popup.el('addFavBtn').click(); await popup.flush();
    const saved = e.bus.data.favorites['AI时代的电源DSP课'];
    const next = e.context.SkipperCore.episodeEntries(saved).find(entry => entry.number === 5);
    assert.equal(next?.openUrl, 'https://www.bilibili.com/video/BV1hJx167EvY/');
});

async function lessonPlayer(index, { initial = {}, rows = [
    ['BV1Db411y7nf', '【动态系统的建模与分析】5_拉普拉斯变换'],
    ['BV1Hb411a7kf', '【动态系统的建模与分析】6_传递函数'],
    ['BV1fb411J76x', '【动态系统的建模与分析】7_单位阶跃响应'],
    ['BV1is411c7u6', '【动态系统的建模与分析】_7.5换个角度分析单位阶跃响应'],
    ['BV1Qb411W7i2', '【动态系统的建模与分析】8_频率响应'],
    ['BVDifferent', '【其他课】9_示例'],
] } = {}) {
    const [bv, title] = rows[index];
    const { e, v, entries } = await periodPlayer(
        title, rows.map(([, title]) => title), `https://www.bilibili.com/video/${bv}/`, initial);
    entries.forEach((node, i) => {
        const row = new Element(); row['data-key'] = rows[i][0];
        node.closest = () => row;
    });
    let detected;
    e.dispatch({ action: 'getNiceTitle' }, {}, result => detected = result);
    return { e, v, entries, info: detected };
}

test('Bilibili bracketed course titles save direct lesson links and decimal lesson numbers', async () => {
    const { e, info } = await lessonPlayer(0);
    assert.equal(info.series, '动态系统的建模与分析');
    assert.equal(info.episode, '第5课');
    e.bus.top = e;
    const popup = env({ html: 'popup.html', bus: e.bus }); await popup.boot('popup.js');
    popup.el('addFavBtn').click(); await popup.flush();
    const saved = e.bus.data.favorites[info.series];
    const core = e.context.SkipperCore;
    const lessons = core.episodeEntries(saved);
    assert.deepEqual(Array.from(lessons, entry => entry.label), ['第5课', '第6课', '第7课', '第7.5课', '第8课']);
    assert.equal(lessons[1].openUrl, 'https://www.bilibili.com/video/BV1Hb411a7kf/');
    assert.equal(lessons[3].openUrl, 'https://www.bilibili.com/video/BV1is411c7u6/');
    assert.equal(core.parseBackup(core.makeBackup(e.bus.data.favorites, [])).favorites[info.series].catalog[3].number, 7.5);

    const seventh = await lessonPlayer(2);
    assert.equal(seventh.info.collectionId, info.collectionId);
    let next;
    seventh.e.dispatch({ action: 'clickNext' }, {}, result => next = result.clicked);
    assert.equal(next, true);
    assert.equal(seventh.e.window.location.href, 'https://www.bilibili.com/video/BV1is411c7u6/');
});

test('a previously saved standalone course lesson upgrades in place and restores its timestamp', async () => {
    const savedName = '我的拉普拉斯收藏';
    const referral = 'https://www.bilibili.com/video/BV1Db411y7nf?trackid=related';
    const old = favorite({ id: 'legacy', series: savedName, episode: 'P1 【动态系统的建模与分析】5', time: 45,
        url: 'https://www.bilibili.com/video/BV1Db411y7nf/?spm_id_from=111&trackid=related&t=45', introTime: 17,
        episodeProgress: { [referral]: { url: referral, episode: 'P1 【动态系统的建模与分析】5', time: 45, duration: 1200, timestamp: 1 } },
        watchMarks: { [referral]: true } });
    const { e, v, info } = await lessonPlayer(0, { initial: { favorites: { [savedName]: old } } });
    v.currentTime = 0;
    await e.tick(v);
    assert.equal(v.currentTime, 45);
    await e.tick(v, 2500);
    await e.tick(v, 2500);
    assert.deepEqual(Object.keys(e.bus.data.favorites), [savedName]);
    const saved = e.bus.data.favorites[savedName];
    assert.equal(saved.id, 'legacy');
    assert.equal(saved.collectionId, info.collectionId);
    assert.equal(saved.episode, '第5课');
    assert.equal(saved.time, 45);
    assert.equal(saved.introTime, 17);
    assert.equal(saved.catalog.length, 5);
    const lessonKey = 'https://www.bilibili.com/video/BV1Db411y7nf';
    assert.deepEqual(Object.keys(saved.episodeProgress), [lessonKey]);
    assert.equal(saved.watchMarks[lessonKey], true);
});

test('an unrelated numbered Bilibili video is not grouped into a course', async () => {
    const { info } = await lessonPlayer(5);
    assert.equal(info.collectionId, undefined);
    assert.equal(info.series, '【其他课】9_示例');
});

test('collection metadata uses real episode and stable id, not playlist position', async () => {
    const { info } = await collectionPlayer();
    assert.equal(info.episode, '第138话');
    assert.equal(info.collectionId, 'bilibili:collection:5892471');
    assert.equal(info.series, '【熟肉】宝可梦地平线');
});
test('different titles in same collection update one bookmark and never restore previous video time', async () => {
    const item = favorite({ series: '自定义名字', collectionId: 'bilibili:collection:5892471', time: 600,
        episode: '第137话', url: 'https://www.bilibili.com/video/BVprevious/', enableIntro: false, enableOutro: false });
    const { e, v } = await collectionPlayer({ favorites: { '自定义名字': item } });
    await e.tick(v); await e.tick(v, 2500);
    assert.equal(Object.keys(e.bus.data.favorites).length, 1);
    assert.equal(e.bus.data.favorites['自定义名字'].episode, '第138话');
    assert.equal(v.currentTime, 100);
});
test('legacy bookmark on same BV upgrades identity without losing switches', async () => {
    const { e, v } = await collectionPlayer({ favorites: { '旧标题': favorite({ series: '旧标题',
        url: 'https://www.bilibili.com/video/BV1ixVa6QEZP?spm_id_from=abc&vd_source=xyz', enableIntro: false }) } });
    await e.tick(v); await e.tick(v, 2500);
    assert.equal(e.bus.data.favorites['旧标题'].collectionId, 'bilibili:collection:5892471');
    assert.equal(e.bus.data.favorites['旧标题'].enableIntro, false);
});
test('next episode is confined to matching collection and stops when missing', async () => {
    const { e, next } = await collectionPlayer();
    let result; e.dispatch({ action: 'clickNext' }, {}, x => result = x);
    assert.equal(result.clicked, true); assert.equal(next.clicks, 1);
    next.title = '第140话'; e.dispatch({ action: 'clickNext' }, {}, x => result = x);
    assert.equal(result.clicked, false); assert.equal(next.clicks, 1);
});
test('same-name collections remain distinct; one-episode overrides round-trip', async () => {
    const e = env(); await e.boot('background.js'); e.bus.background = e;
    for (const n of [1, 2]) await e.mutate({ type: 'add', item: favorite({ collectionId: `bilibili:collection:${n}` }) });
    assert.equal(Object.keys(e.bus.data.favorites).length, 2);
    const [key, item] = Object.entries(e.bus.data.favorites)[0];
    await e.mutate({ type: 'patch', key, id: item.id, episodeUrl: item.url, patch: { introTime: 12, enableIntro: true } });
    const core = e.context.SkipperCore, saved = e.bus.data.favorites[key];
    assert.equal(core.settings({ whitelistMode: true }, saved, item.url).introTime, 12);
    assert.equal(core.settings({ whitelistMode: true }, saved, item.url + '?p=2').introTime, 90);
    assert.ok(core.parseBackup(core.makeBackup(e.bus.data.favorites, [])).favorites[key].episodeSettings);
});
test('popup collection bookmark defaults skip off and saves per-episode controls', async () => {
    const { e: page, info } = await collectionPlayer();
    page.bus.top = page;
    const popup = env({ html: 'popup.html', bus: page.bus }); await popup.boot('popup.js');
    popup.el('addFavBtn').click(); await popup.flush();
    let saved = popup.bus.data.favorites[info.series];
    assert.equal(saved.collectionId, info.collectionId);
    assert.equal(saved.episode, '第138话');
    assert.equal(saved.enableIntro, false); assert.equal(saved.enableOutro, false);
    assert.equal(popup.el('enableIntro').checked, false);
    popup.el('episodeScope').checked = true; popup.el('episodeScope').fire('change');
    popup.el('introTime').value = '17'; popup.el('introTime').fire('input'); await popup.flush();
    saved = popup.bus.data.favorites[info.series];
    assert.equal(saved.episodeSettings[popup.context.SkipperCore.canonicalUrl(info.url)].introTime, 17);
    assert.notEqual(saved.introTime, 17);
});
test('unwatched episode navigation selects inside the collection before recording progress', async () => {
    const { e, v, h1, next } = await collectionPlayer({ favorites: { '收藏': favorite({ series: '收藏', collectionId: 'bilibili:collection:5892471' }) } });
    e.window.location.href += '?skipper_collection=bilibili%3Acollection%3A5892471&skipper_episode=139';
    e.window.history = { replaceState(_, __, url) { e.window.location.href = url; } };
    await e.tick(v); assert.equal(next.clicks, 1); assert.equal(e.bus.data.favorites['收藏'].episode, '第1集');
    h1.textContent = '宝可梦地平线 第139话';
    await e.tick(v); await e.tick(v, 2500);
    assert.equal(e.bus.data.favorites['收藏'].episode, '第139话');
    assert.ok(!e.window.location.href.includes('skipper_episode'));
    assert.equal(e.bus.data.favorites['收藏'].catalog[0].number, 139);
});

test('episode selection retries after the site has had time to attach its player controls', async () => {
    const { e, v, h1, next } = await collectionPlayer();
    e.window.location.href += '?skipper_collection=bilibili%3Acollection%3A5892471&skipper_episode=139';
    e.window.history = { replaceState(_, __, url) { e.window.location.href = url; } };
    await e.tick(v);
    await e.tick(v, 200);
    assert.equal(next.clicks, 1);
    await e.tick(v, 1200);
    assert.equal(next.clicks, 2);
    h1.textContent = '宝可梦地平线 第139话';
    await e.tick(v, 1200);
    assert.equal(next.clicks, 2);
    assert.ok(!e.window.location.href.includes('skipper_episode'));
});
