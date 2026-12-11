(() => {
  const pageSize = 20;
  const homeIcon = '<svg aria-hidden="true" width="38" height="46" viewBox="0 0 38 46"><path d="M19 44C15 37 2 27 2 19a17 17 0 1 1 34 0c0 8-13 18-17 25Z" fill="currentColor" stroke="white" stroke-width="2"/><path d="m9 19 10-9 10 9h-3v9h-5v-7h-4v7h-5v-9Z" fill="#fff6e8"/></svg>';
  const schoolTypes = [['', 'All schools'], ['public', 'Public'], ['charter', 'Charter'], ['private', 'Private']];
  const gradeLevels = [['', 'All grade levels'], ['p', 'Nursery / preschool'], ['e', 'Elementary / grade school'], ['m', 'Middle school'], ['h', 'High school']];

  function element(tag, content = '', component = '') {
    const node = document.createElement(tag);
    node.textContent = content;
    if (component) node.className = `gs-school-map__${component}`;
    return node;
  }

  function https(value) {
    try {
      const url = new URL(value, location.href);
      return url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === location.origin) ? url.href : '';
    } catch {
      return '';
    }
  }

  function link(text, value) {
    const url = value && https(value);
    if (!url) return element('strong', text);
    const anchor = element('a', text);
    anchor.href = url;
    return anchor;
  }

  function validPoint(point) {
    return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) &&
      Math.abs(point[0]) <= 90 && Math.abs(point[1]) <= 180;
  }

  function milesBetween([lat, lng], [schoolLat, schoolLng]) {
    const radians = Math.PI / 180;
    const arc = Math.sin((schoolLat - lat) * radians / 2) ** 2 +
      Math.cos(lat * radians) * Math.cos(schoolLat * radians) * Math.sin((schoolLng - lng) * radians / 2) ** 2;
    return 3958.8 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(Math.max(0, 1 - arc)));
  }

  function button(label, action) {
    const node = element('button', label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function select(fields, label, options) {
    const host = element('label', label);
    const control = element('select');
    for (const [value, name] of options) {
      const option = element('option', name);
      option.value = value;
      control.append(option);
    }
    host.append(control);
    fields.append(host);
    return control;
  }

  window.mountGreatSchoolsMap = function mountGreatSchoolsMap(host, options) {
    const {
      mode = 'nearby', center, city, radiusMiles = 5, tiles, attribution = {},
      title = mode === 'nearby' ? 'Nearby schools' : city ? `Schools in ${city}` : 'Explore schools',
      showSearch = mode !== 'nearby',
      description = mode === 'nearby'
        ? `Explore schools within ${radiusMiles} miles. Confirm attendance boundaries and enrollment with the district.`
        : `${city ? `Explore schools with a ${city} address.` : 'Explore schools in this area.'} Confirm attendance boundaries and enrollment with the district.`,
    } = options;
    const nearby = mode === 'nearby';
    const hasCenter = validPoint(center);
    const section = element('section');
    section.className = 'gs-school-map';
    section.setAttribute('aria-label', title);
    const status = element('p');
    status.setAttribute('role', 'status');
    section.append(element('h2', title), element('p', description), status);
    host.append(section);

    let map, markers, pending;
    let removed = false;

    function show(schools) {
      const filters = element('div', '', 'filters');
      const type = select(filters, 'School type', schoolTypes);
      const grade = select(filters, 'Grade level', gradeLevels);
      const query = element('input');
      query.type = 'search';
      query.placeholder = 'School name or street';
      if (showSearch) {
        const label = element('label', 'Search schools', 'search');
        label.append(query);
        filters.prepend(label);
      }

      const layout = element('div', '', 'layout');
      const viewport = element('div', '', 'viewport');
      viewport.setAttribute('aria-label', 'School map');
      const list = element('ol', '', 'list');
      list.tabIndex = 0;
      list.setAttribute('aria-label', 'Schools');
      const count = element('span', '', 'count');
      count.setAttribute('role', 'status');
      const pager = element('div', '', 'pager');
      const pageLabel = element('span');
      let page = 0;
      let expanded = false;
      const prev = button('‹ Previous', () => { page -= 1; render(); });
      const next = button('Next ›', () => { page += 1; render(); });
      const viewAll = button('View all schools', () => { expanded = !expanded; page = 0; render(); });
      const credit = element('div', '', 'credit');

      const explore = options.exploreUrl || (hasCenter ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(center.join(','))}` : '');
      if (explore) credit.append(link('Explore the area', explore));
      if (attribution.directoryUrl) credit.append(link(attribution.directoryLabel || 'GreatSchools directory', attribution.directoryUrl));
      if (attribution.notice) credit.append(element('small', attribution.notice, 'notice'));
      const source = link('GreatSchools.org', attribution.url || 'https://www.greatschools.org/');
      source.className = 'gs-school-map__provider';
      const logoUrl = attribution.logoUrl && https(attribution.logoUrl);
      if (logoUrl) {
        const logo = element('img');
        logo.alt = 'GreatSchools.org';
        logo.width = 110;
        logo.src = logoUrl;
        source.replaceChildren(logo);
      }
      credit.append(source);

      filters.append(count, viewAll);
      layout.append(viewport, list);
      pager.append(prev, pageLabel, next);
      section.append(filters, layout, pager, credit);

      if (window.L && tiles?.url && (hasCenter || schools.some(school => validPoint(school.point)))) {
        try {
          const initialCenter = hasCenter ? center : schools.find(school => validPoint(school.point)).point;
          map = L.map(viewport, { scrollWheelZoom: false }).setView(initialCenter, 13);
          L.tileLayer(tiles.url, { attribution: tiles.attribution, maxZoom: tiles.maxZoom ?? 19 }).addTo(map);
          markers = L.layerGroup().addTo(map);
          if (nearby && hasCenter && options.showCenterMarker !== false) {
            L.marker(center, {
              title: 'Rental location', zIndexOffset: 500, interactive: false, keyboard: false,
              icon: L.divIcon({ className: 'gs-school-map__home', html: homeIcon, iconSize: [38, 46], iconAnchor: [19, 44] }),
            }).addTo(map);
          }
        } catch {
          map?.remove();
          map = undefined;
          markers = undefined;
        }
      }
      viewport.hidden = !map;
      layout.toggleAttribute('data-list-only', !map);

      function render() {
        const search = query.value.trim().toLowerCase();
        const matches = schools.filter(school =>
          (!type.value || school.type?.toLowerCase() === type.value) &&
          (!grade.value || school.gradeLevels?.includes(grade.value)) &&
          (!search || `${school.name} ${school.street || ''}`.toLowerCase().includes(search))
        );
        const pages = Math.max(1, Math.ceil(matches.length / pageSize));
        page = Math.min(pages - 1, Math.max(0, page));
        const start = expanded ? 0 : page * pageSize;
        const end = expanded ? matches.length : Math.min(start + pageSize, matches.length);
        count.textContent = matches.length
          ? `${start + 1}–${end} of ${matches.length} ${matches.length === 1 ? 'school' : 'schools'}`
          : schools.length ? 'No schools match these filters.' : 'No schools are listed for this area.';
        list.replaceChildren();
        markers?.clearLayers();
        list.hidden = !matches.length;
        viewAll.hidden = matches.length <= pageSize;
        viewAll.textContent = expanded ? 'Show fewer schools' : 'View all schools';
        pager.hidden = expanded || matches.length <= pageSize;
        prev.disabled = page === 0;
        next.disabled = page + 1 === pages;
        pageLabel.textContent = `Page ${page + 1} of ${pages}`;

        const points = hasCenter ? [center] : [];
        for (const [index, school] of matches.entries()) {
          const number = index + 1;
          const shown = index >= start && index < end;
          if (shown) {
            const row = element('li', '', 'row');
            const info = element('div');
            info.append(link(school.name, school.profileUrl));
            const typeAndGrade = [school.type, school.grades && `Grades ${school.grades}`].filter(Boolean).join(' · ');
            const address = [school.street, school.city, school.state, school.zip].filter(Boolean).join(', ');
            if (typeAndGrade) info.append(element('small', typeAndGrade));
            if (address) info.append(element('small', address));
            row.append(element('span', String(number), 'number'), info);
            list.append(row);
          }
          if (markers && (!nearby || shown) && validPoint(school.point)) {
            points.push(school.point);
            L.marker(school.point, {
              title: `${number}. ${school.name}`, alt: school.name,
              icon: L.divIcon({ className: 'gs-school-map__pin', html: String(number), iconSize: [26, 26] }),
            }).bindPopup(link(school.name, school.profileUrl)).addTo(markers);
          }
        }
        if (map && points.length) map.fitBounds(points, { padding: [24, 24], maxZoom: 15, animate: false });
        list.scrollTop = 0;
      }

      function resetPage() { page = 0; expanded = false; render(); }
      for (const control of [type, grade]) control.addEventListener('change', resetPage);
      query.addEventListener('input', resetPage);
      render();
    }

    async function load() {
      status.textContent = 'Loading schools…';
      pending = new AbortController();
      try {
        const records = options.schools ?? await options.loadSchools({ center, radiusMiles, city, signal: pending.signal });
        if (removed) return;
        if (!Array.isArray(records)) throw new TypeError('Expected an array of schools');
        let schools = records.filter(school => school && typeof school.name === 'string' && school.name.trim());
        if (nearby) {
          schools = schools.map(school => ({
            ...school,
            distanceMiles: Number.isFinite(school.distanceMiles) ? school.distanceMiles :
              hasCenter && validPoint(school.point) ? milesBetween(center, school.point) : Infinity,
          })).filter(school => school.distanceMiles >= 0 && school.distanceMiles <= radiusMiles)
            .sort((a, b) => a.distanceMiles - b.distanceMiles);
        }
        show(schools);
        status.remove();
      } catch {
        if (removed) return;
        map?.remove();
        map = undefined;
        markers = undefined;
        for (const node of Array.from(section.children).slice(3)) node.remove();
        status.replaceChildren('School information is temporarily unavailable. ', button('Try again', load));
      }
    }

    load();
    return () => {
      removed = true;
      pending?.abort();
      map?.remove();
      section.remove();
    };
  };
})();
