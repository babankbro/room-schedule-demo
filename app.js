(() => {
  'use strict';

  const CSV_PATH = './room-bookings.csv';
  const START_HOUR = 8;
  const END_HOUR = 17;
  const DAY_START_MIN = START_HOUR * 60;
  const DAY_END_MIN = END_HOUR * 60;
  const HOUR_HEIGHT = 112;
  const TOTAL_HEIGHT = (END_HOUR - START_HOUR) * HOUR_HEIGHT;

  const THAI_WEEKDAYS = [
    'วันอาทิตย์',
    'วันจันทร์',
    'วันอังคาร',
    'วันพุธ',
    'วันพฤหัสบดี',
    'วันศุกร์',
    'วันเสาร์',
  ];

  const THAI_MONTHS_SHORT = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];

  const THAI_MONTHS_FULL = [
    'มกราคม',
    'กุมภาพันธ์',
    'มีนาคม',
    'เมษายน',
    'พฤษภาคม',
    'มิถุนายน',
    'กรกฎาคม',
    'สิงหาคม',
    'กันยายน',
    'ตุลาคม',
    'พฤศจิกายน',
    'ธันวาคม',
  ];

  const DEFAULT_ROOM_ORDER = [
    'ห้องประชุม 1',
    'ห้องประชุม 2',
    'ห้องประชุมเล็ก',
    'ห้องปัญญาประดิษฐ์ประยุกต์',
  ];

  const ROOM_CAPACITIES = {
    'ห้องประชุม 1': 20,
    'ห้องประชุม 2': 12,
    'ห้องปัญญาประดิษฐ์ประยุกต์': 30,
    'ห้องประชุมเล็ก': 8,
  };

  const THEME_COUNT = 6;

  function getRoomCapacity(roomName) {
    return Object.prototype.hasOwnProperty.call(ROOM_CAPACITIES, roomName)
      ? ROOM_CAPACITIES[roomName]
      : null;
  }

  function isOverCapacity(booking) {
    const capacity = getRoomCapacity(booking.room);
    return capacity !== null && booking.attendees !== null && booking.attendees > capacity;
  }

  function parseTimeToMinutes(timeStr) {
    if (!timeStr) return NaN;
    const parts = String(timeStr).trim().split(':');
    if (parts.length !== 2) return NaN;
    const hours = Number(parts[0]);
    const minutes = Number(parts[1]);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return NaN;
    return hours * 60 + minutes;
  }

  function parseIsoDate(dateStr) {
    const [year, month, day] = String(dateStr).trim().split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  function toIsoDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function formatShortThaiDate(date) {
    return `${date.getDate()} ${THAI_MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
  }

  function formatWeekRangeLabel(weekDays) {
    if (!weekDays.length) return '';
    const first = weekDays[0].date;
    const last = weekDays[weekDays.length - 1].date;

    if (
      first.getFullYear() === last.getFullYear() &&
      first.getMonth() === last.getMonth()
    ) {
      return `สัปดาห์วันที่ ${first.getDate()} – ${last.getDate()} ${THAI_MONTHS_FULL[first.getMonth()]} ${first.getFullYear()} (จันทร์–ศุกร์)`;
    }

    return `สัปดาห์วันที่ ${formatShortThaiDate(first)} – ${formatShortThaiDate(last)} (จันทร์–ศุกร์)`;
  }

  function formatHourLabel(hour) {
    return `${String(hour).padStart(2, '0')}:00`;
  }

  function formatMinutesToTime(totalMinutes) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  function formatDurationThai(minutes) {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs > 0 && mins > 0) return `${hrs} ชม. ${mins} นาที`;
    if (hrs > 0) return `${hrs} ชม.`;
    return `${mins} นาที`;
  }

  function formatDateWithWeekday(dateStr) {
    const date = parseIsoDate(dateStr);
    return `${THAI_WEEKDAYS[date.getDay()]} ${formatShortThaiDate(date)}`;
  }

  function buildWeekDays(bookings) {
    let baseDate = new Date();
    if (bookings.length > 0) {
      const sortedDates = bookings
        .map((item) => item.date)
        .filter(Boolean)
        .sort();
      if (sortedDates.length > 0) {
        baseDate = parseIsoDate(sortedDates[0]);
      }
    }

    const dayOfWeek = baseDate.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate() + diffToMonday
    );

    const days = [];
    for (let i = 0; i < 5; i += 1) {
      const current = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() + i
      );
      days.push({
        iso: toIsoDate(current),
        date: current,
        weekdayLabel: THAI_WEEKDAYS[current.getDay()],
        shortDate: formatShortThaiDate(current),
      });
    }
    return days;
  }

  function normalizeRows(rawRows) {
    return rawRows
      .map((row, index) => {
        const startTime = row['เวลาเริ่ม'] || '';
        const endTime = row['เวลาสิ้นสุด'] || '';
        const startMin = parseTimeToMinutes(startTime);
        const endMin = parseTimeToMinutes(endTime);
        const attendeesRaw = Number(row['จำนวนผู้เข้าร่วม']);
        const id = row['เลขที่จอง'] || '';

        return {
          key: id || `row-${index + 1}`,
          id,
          date: row['วันที่'] || '',
          startTime,
          endTime,
          startMin,
          endMin,
          room: row['ห้อง'] || '',
          topic: row['หัวข้อ'] || '',
          department: row['หน่วยงาน'] || '',
          attendees: Number.isFinite(attendeesRaw) ? attendeesRaw : null,
        };
      })
      .filter(
        (item) =>
          item.date &&
          item.room &&
          Number.isFinite(item.startMin) &&
          Number.isFinite(item.endMin) &&
          item.endMin > item.startMin
      )
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        if (a.startMin !== b.startMin) return a.startMin - b.startMin;
        if (a.endMin !== b.endMin) return b.endMin - a.endMin;
        return a.room.localeCompare(b.room, 'th');
      });
  }

  /**
   * ตรวจจับคู่รายการที่เวลาชนกันตามนิยามใน PLAN.md:
   * ห้องเดียวกัน + วันเดียวกัน + A.startMin < B.endMin && B.startMin < A.endMin
   * (รายการที่จบและเริ่มต่อกันพอดี เช่น 10:30 ไม่นับว่าชน)
   */
  function detectConflicts(bookings) {
    const groups = new Map();

    for (const booking of bookings) {
      const groupKey = `${booking.date}__${booking.room}`;
      if (!groups.has(groupKey)) {
        groups.set(groupKey, []);
      }
      groups.get(groupKey).push(booking);
    }

    const conflictPairs = [];
    const conflictKeys = new Set();
    const conflictsByKey = new Map();

    function addConflictRelation(sourceKey, otherBooking, overlapStartTime, overlapEndTime) {
      if (!conflictsByKey.has(sourceKey)) {
        conflictsByKey.set(sourceKey, []);
      }
      conflictsByKey.get(sourceKey).push({
        otherBooking,
        overlapStartTime,
        overlapEndTime,
      });
    }

    for (const groupBookings of groups.values()) {
      const sorted = [...groupBookings].sort((a, b) => {
        if (a.startMin !== b.startMin) return a.startMin - b.startMin;
        if (a.endMin !== b.endMin) return a.endMin - b.endMin;
        return a.id.localeCompare(b.id, 'th');
      });

      for (let i = 0; i < sorted.length; i += 1) {
        for (let j = i + 1; j < sorted.length; j += 1) {
          const first = sorted[i];
          const second = sorted[j];

          if (first.startMin < second.endMin && second.startMin < first.endMin) {
            const overlapStartMin = Math.max(first.startMin, second.startMin);
            const overlapEndMin = Math.min(first.endMin, second.endMin);
            const overlapStartTime = formatMinutesToTime(overlapStartMin);
            const overlapEndTime = formatMinutesToTime(overlapEndMin);

            conflictKeys.add(first.key);
            conflictKeys.add(second.key);
            addConflictRelation(first.key, second, overlapStartTime, overlapEndTime);
            addConflictRelation(second.key, first, overlapStartTime, overlapEndTime);

            conflictPairs.push({
              date: first.date,
              room: first.room,
              first,
              second,
              overlapStartMin,
              overlapEndMin,
              overlapStartTime,
              overlapEndTime,
              overlapDurationMin: overlapEndMin - overlapStartMin,
            });
          }
        }
      }
    }

    conflictPairs.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.overlapStartMin !== b.overlapStartMin) {
        return a.overlapStartMin - b.overlapStartMin;
      }
      if (a.room !== b.room) return a.room.localeCompare(b.room, 'th');
      return a.first.id.localeCompare(b.first.id, 'th');
    });

    return { conflictPairs, conflictKeys, conflictsByKey };
  }

  function buildRoomThemeMap(bookings) {
    const roomCounts = new Map();
    for (const item of bookings) {
      roomCounts.set(item.room, (roomCounts.get(item.room) || 0) + 1);
    }

    const orderedRooms = [];
    for (const roomName of DEFAULT_ROOM_ORDER) {
      if (roomCounts.has(roomName)) {
        orderedRooms.push(roomName);
      }
    }

    const extraRooms = Array.from(roomCounts.keys())
      .filter((name) => !orderedRooms.includes(name))
      .sort((a, b) => a.localeCompare(b, 'th'));

    const allRooms = [...orderedRooms, ...extraRooms];
    const themeMap = new Map();

    allRooms.forEach((roomName, index) => {
      themeMap.set(roomName, {
        className: `room-theme-${index % THEME_COUNT}`,
        count: roomCounts.get(roomName) || 0,
      });
    });

    return { rooms: allRooms, themeMap };
  }

  /**
   * จัดตำแหน่งคอลัมน์ย่อยภายในวันเดียวกัน เพื่อให้รายการที่เกิดในช่วงเวลาเดียวกัน
   * วางเคียงข้างกันได้โดยไม่ซ้อนทับจนบังข้อความกัน
   */
  function layoutDayBookings(dayBookings) {
    if (!dayBookings.length) return [];

    const sorted = [...dayBookings].sort((a, b) => {
      if (a.startMin !== b.startMin) return a.startMin - b.startMin;
      if (a.endMin !== b.endMin) return b.endMin - a.endMin;
      return a.room.localeCompare(b.room, 'th');
    });

    const clusters = [];
    let currentCluster = [];
    let clusterMaxEnd = -1;

    for (const booking of sorted) {
      if (currentCluster.length === 0 || booking.startMin < clusterMaxEnd) {
        currentCluster.push(booking);
        clusterMaxEnd = Math.max(clusterMaxEnd, booking.endMin);
      } else {
        clusters.push(currentCluster);
        currentCluster = [booking];
        clusterMaxEnd = booking.endMin;
      }
    }

    if (currentCluster.length > 0) {
      clusters.push(currentCluster);
    }

    const positioned = [];

    for (const cluster of clusters) {
      const columnEndTimes = [];
      const placements = [];

      for (const booking of cluster) {
        let assignedCol = -1;
        for (let col = 0; col < columnEndTimes.length; col += 1) {
          if (columnEndTimes[col] <= booking.startMin) {
            assignedCol = col;
            break;
          }
        }

        if (assignedCol === -1) {
          assignedCol = columnEndTimes.length;
          columnEndTimes.push(booking.endMin);
        } else {
          columnEndTimes[assignedCol] = booking.endMin;
        }

        placements.push({ booking, col: assignedCol });
      }

      const totalCols = columnEndTimes.length;
      for (const item of placements) {
        positioned.push({
          booking: item.booking,
          col: item.col,
          totalCols,
        });
      }
    }

    return positioned;
  }

  function formatHoursNumber(hours) {
    return Number.isInteger(hours)
      ? hours.toLocaleString('th-TH')
      : hours.toLocaleString('th-TH', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  function renderSummaryCards(bookings, allRooms, themeMap, conflictInfo, isFiltered) {
    // การ์ด 1: จำนวนการจองทั้งหมด
    const totalBookingsEl = document.getElementById('kpi-total-bookings');
    const totalSubEl = document.getElementById('kpi-total-sub');
    const uniqueDates = new Set(bookings.map((item) => item.date)).size;
    const activeRooms = new Set(bookings.map((item) => item.room)).size;
    totalBookingsEl.textContent = bookings.length.toLocaleString('th-TH');
    if (bookings.length === 0) {
      totalSubEl.textContent = 'ไม่พบรายการที่ตรงตามเงื่อนไข';
    } else {
      totalSubEl.textContent = `ครอบคลุม ${uniqueDates} วันทำการ · ${activeRooms} ห้องประชุม`;
    }

    // การ์ด 2: จำนวนคู่ที่ชนกัน
    const conflictCardEl = document.getElementById('kpi-conflict-card');
    const conflictPairsEl = document.getElementById('kpi-conflict-pairs');
    const conflictSubEl = document.getElementById('kpi-conflict-sub');
    const pairCount = conflictInfo.conflictPairs.length;
    conflictPairsEl.textContent = pairCount.toLocaleString('th-TH');
    if (pairCount > 0) {
      conflictCardEl.classList.remove('is-ok');
      conflictSubEl.textContent = `เกี่ยวข้อง ${conflictInfo.conflictKeys.size} รายการ · คลิกดูรายละเอียด`;
    } else {
      conflictCardEl.classList.add('is-ok');
      conflictSubEl.textContent = isFiltered
        ? 'ไม่พบรายการชนในเงื่อนไขที่กรอง'
        : 'ไม่พบรายการที่เวลาซ้อนทับกัน';
    }

    // การ์ด 3: ห้องที่ถูกจองมากที่สุด (คำนวณจากรายการที่กรองแล้ว และใช้สีประจำห้องเดิม)
    const topRoomCardEl = document.getElementById('kpi-top-room-card');
    const topRoomEl = document.getElementById('kpi-top-room');
    const topRoomSubEl = document.getElementById('kpi-top-room-sub');

    const roomCounts = new Map();
    for (const item of bookings) {
      roomCounts.set(item.room, (roomCounts.get(item.room) || 0) + 1);
    }

    let maxCount = 0;
    let topRooms = [];
    for (const roomName of allRooms) {
      const count = roomCounts.get(roomName) || 0;
      if (count > maxCount) {
        maxCount = count;
        topRooms = [roomName];
      } else if (count === maxCount && count > 0) {
        topRooms.push(roomName);
      }
    }

    for (let i = 0; i < THEME_COUNT; i += 1) {
      topRoomCardEl.classList.remove(`room-theme-${i}`);
    }

    if (topRooms.length > 0) {
      topRoomCardEl.classList.remove('is-empty');
      const primaryRoomInfo = themeMap.get(topRooms[0]);
      if (primaryRoomInfo) {
        topRoomCardEl.classList.add(primaryRoomInfo.className);
      }
      topRoomEl.textContent = topRooms.join(', ');
      const sharePct = ((maxCount / bookings.length) * 100).toFixed(1).replace(/\.0$/, '');
      topRoomSubEl.textContent = `${maxCount} รายการ (${sharePct}% ของรายการที่แสดง)`;
    } else {
      topRoomCardEl.classList.add('is-empty');
      topRoomEl.textContent = '-';
      topRoomSubEl.textContent = 'ไม่มีรายการที่ตรงเงื่อนไข';
    }

    // การ์ด 4: ชั่วโมงการใช้ห้องรวม
    const totalHoursEl = document.getElementById('kpi-total-hours');
    const totalHoursSubEl = document.getElementById('kpi-total-hours-sub');
    const totalMinutes = bookings.reduce((sum, item) => sum + (item.endMin - item.startMin), 0);
    const totalHours = totalMinutes / 60;
    const avgHours = bookings.length > 0 ? totalHours / bookings.length : 0;

    totalHoursEl.textContent = formatHoursNumber(totalHours);
    totalHoursSubEl.textContent =
      bookings.length > 0
        ? `เฉลี่ย ${avgHours.toFixed(1)} ชม./รายการ`
        : 'ไม่มีระยะเวลาการใช้ห้อง';

    // การ์ด 5: จำนวนรายการที่ผู้เข้าร่วมเกินความจุห้อง
    const overcapCardEl = document.getElementById('kpi-overcap-card');
    const overcapCountEl = document.getElementById('kpi-overcap-count');
    const overcapSubEl = document.getElementById('kpi-overcap-sub');
    const overcapCount = bookings.filter(isOverCapacity).length;

    overcapCountEl.textContent = overcapCount.toLocaleString('th-TH');
    if (overcapCount > 0) {
      overcapCardEl.classList.remove('is-ok');
      overcapSubEl.textContent = 'ผู้เข้าร่วมเกินความจุที่ห้องรองรับ';
    } else {
      overcapCardEl.classList.add('is-ok');
      overcapSubEl.textContent = isFiltered
        ? 'ไม่พบรายการเกินความจุในเงื่อนไขที่กรอง'
        : 'ทุกรายการอยู่ในเกณฑ์ความจุห้อง';
    }
  }

  function renderHeader(weekDays, allRooms, themeMap, filteredBookings, isFiltered) {
    const weekRangeEl = document.getElementById('week-range');
    const legendEl = document.getElementById('room-legend');

    weekRangeEl.textContent = formatWeekRangeLabel(weekDays);

    const filteredCounts = new Map();
    for (const item of filteredBookings) {
      filteredCounts.set(item.room, (filteredCounts.get(item.room) || 0) + 1);
    }

    legendEl.textContent = '';
    for (const roomName of allRooms) {
      const info = themeMap.get(roomName);
      const count = filteredCounts.get(roomName) || 0;
      const capacity = getRoomCapacity(roomName);
      const itemEl = document.createElement('div');
      itemEl.className = `legend-item ${info.className}${
        isFiltered && count === 0 ? ' is-dimmed' : ''
      }`;
      if (capacity !== null) {
        itemEl.title = `${roomName} (ความจุสูงสุด ${capacity} คน)`;
      }

      const dotEl = document.createElement('span');
      dotEl.className = 'legend-dot';

      const nameEl = document.createElement('span');
      nameEl.textContent = roomName;

      const countEl = document.createElement('span');
      countEl.className = 'legend-count';
      countEl.textContent = `(${count})`;

      itemEl.append(dotEl, nameEl, countEl);
      legendEl.appendChild(itemEl);
    }

    const dividerEl = document.createElement('span');
    dividerEl.className = 'legend-divider';
    dividerEl.setAttribute('aria-hidden', 'true');
    legendEl.appendChild(dividerEl);

    const conflictLegend = document.createElement('div');
    conflictLegend.className = 'legend-item legend-item-conflict';

    const conflictChip = document.createElement('span');
    conflictChip.className = 'conflict-badge';
    conflictChip.textContent = 'ชน';

    const conflictLabel = document.createElement('span');
    conflictLabel.textContent = 'รายการเวลาชนกัน';

    conflictLegend.append(conflictChip, conflictLabel);
    legendEl.appendChild(conflictLegend);

    const overcapLegend = document.createElement('div');
    overcapLegend.className = 'legend-item legend-item-overcap';

    const overcapChip = document.createElement('span');
    overcapChip.className = 'capacity-badge';
    overcapChip.textContent = 'เกินความจุ';

    const overcapLabel = document.createElement('span');
    overcapLabel.textContent = 'ผู้เข้าร่วมเกินความจุห้อง';

    overcapLegend.append(overcapChip, overcapLabel);
    legendEl.appendChild(overcapLegend);
  }

  function createStatusBadges(isConflict, overCap) {
    if (!isConflict && !overCap) return null;

    const wrap = document.createElement('div');
    wrap.className = 'card-badges';

    if (isConflict) {
      const badgeEl = document.createElement('span');
      badgeEl.className = 'conflict-badge';
      badgeEl.textContent = 'ชน';
      wrap.appendChild(badgeEl);
    }

    if (overCap) {
      const capBadgeEl = document.createElement('span');
      capBadgeEl.className = 'capacity-badge';
      capBadgeEl.textContent = 'เกินความจุ';
      wrap.appendChild(capBadgeEl);
    }

    return wrap;
  }

  function attachCardInteraction(cardEl, booking, isConflict, overCap) {
    cardEl.tabIndex = 0;
    cardEl.setAttribute('role', 'button');

    const statusNotes = [];
    if (isConflict) statusNotes.push('สถานะเวลาชนกัน');
    if (overCap) statusNotes.push('สถานะเกินความจุห้อง');

    const ariaParts = [
      booking.id || 'รายการจอง',
      booking.room,
      booking.topic,
      `เวลา ${booking.startTime} ถึง ${booking.endTime} น.`,
    ];
    if (statusNotes.length > 0) {
      ariaParts.push(statusNotes.join(' และ '));
    }
    ariaParts.push('กด Enter เพื่อดูรายละเอียด');
    cardEl.setAttribute('aria-label', ariaParts.join(' '));

    cardEl.addEventListener('click', () => {
      openBookingModal(booking, cardEl);
    });

    cardEl.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openBookingModal(booking, cardEl);
      }
    });
  }

  function createBookingCard(positionedItem, themeMap, conflictInfo) {
    const { booking, col, totalCols } = positionedItem;
    const isConflict = conflictInfo.conflictKeys.has(booking.key);
    const overCap = isOverCapacity(booking);
    const capacity = getRoomCapacity(booking.room);
    const clampedStart = Math.max(booking.startMin, DAY_START_MIN);
    const clampedEnd = Math.min(booking.endMin, DAY_END_MIN);
    const topPx = ((clampedStart - DAY_START_MIN) / 60) * HOUR_HEIGHT;
    const rawHeightPx = ((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT;
    const heightPx = Math.max(rawHeightPx - 3, 28);

    const horizontalPadding = 5;
    const columnGap = 4;
    const widthPercent = 100 / totalCols;
    const leftPercent = col * widthPercent;

    const cardEl = document.createElement('article');
    const themeInfo = themeMap.get(booking.room);
    cardEl.className = `booking-card ${themeInfo ? themeInfo.className : 'room-theme-0'}${
      isConflict ? ' is-conflict' : ''
    }${overCap ? ' is-overcap' : ''}`;
    cardEl.dataset.bookingKey = booking.key;
    cardEl.style.top = `${topPx + 1}px`;
    cardEl.style.height = `${heightPx}px`;
    cardEl.style.left = `calc(${leftPercent}% + ${col === 0 ? horizontalPadding : columnGap / 2}px)`;
    cardEl.style.width = `calc(${widthPercent}% - ${
      totalCols === 1
        ? horizontalPadding * 2
        : col === 0 || col === totalCols - 1
          ? horizontalPadding + columnGap / 2
          : columnGap
    }px)`;

    const tooltipParts = [
      `${booking.room}`,
      `${booking.topic}`,
      `เวลา ${booking.startTime} – ${booking.endTime} น.`,
    ];
    if (booking.id) tooltipParts.push(`เลขที่จอง: ${booking.id}`);
    if (booking.department) tooltipParts.push(`หน่วยงาน: ${booking.department}`);
    if (booking.attendees !== null) {
      tooltipParts.push(
        capacity !== null
          ? `ผู้เข้าร่วม: ${booking.attendees} คน (ความจุห้อง ${capacity} คน)`
          : `ผู้เข้าร่วม: ${booking.attendees} คน`
      );
    }
    if (overCap && capacity !== null) {
      tooltipParts.push(`เกินความจุห้อง (${booking.attendees}/${capacity} คน)`);
    }
    if (isConflict) {
      const relations = conflictInfo.conflictsByKey.get(booking.key) || [];
      for (const rel of relations) {
        const otherLabel = rel.otherBooking.id || rel.otherBooking.topic;
        tooltipParts.push(
          `เวลาชนกับ ${otherLabel} (ทับกัน ${rel.overlapStartTime} – ${rel.overlapEndTime} น.)`
        );
      }
    }
    tooltipParts.push('คลิกหรือกด Enter เพื่อดูรายละเอียดครบถ้วน');
    cardEl.title = tooltipParts.join('\n');

    const topRowEl = document.createElement('div');
    topRowEl.className = 'booking-card-top';

    const roomWrapEl = document.createElement('div');
    roomWrapEl.className = 'booking-room-wrap';

    const roomDotEl = document.createElement('span');
    roomDotEl.className = 'booking-room-dot';
    roomDotEl.setAttribute('aria-hidden', 'true');

    const roomEl = document.createElement('div');
    roomEl.className = 'booking-room';
    roomEl.textContent = booking.room;

    roomWrapEl.append(roomDotEl, roomEl);
    topRowEl.appendChild(roomWrapEl);

    const badgesEl = createStatusBadges(isConflict, overCap);
    if (badgesEl) {
      topRowEl.appendChild(badgesEl);
    }

    const topicEl = document.createElement('div');
    topicEl.className = 'booking-topic';
    topicEl.textContent = booking.topic;

    const timeEl = document.createElement('div');
    timeEl.className = 'booking-time';
    timeEl.textContent = `${booking.startTime} – ${booking.endTime} น.`;

    cardEl.append(topRowEl, topicEl, timeEl);
    attachCardInteraction(cardEl, booking, isConflict, overCap);
    return cardEl;
  }

  function renderWeeklyCalendar(weekDays, bookings, themeMap, conflictInfo) {
    const container = document.getElementById('weekly-calendar');
    container.textContent = '';

    const bookingsByDate = new Map();
    for (const booking of bookings) {
      if (!bookingsByDate.has(booking.date)) {
        bookingsByDate.set(booking.date, []);
      }
      bookingsByDate.get(booking.date).push(booking);
    }

    // Header Row (เวลา + จันทร์ถึงศุกร์)
    const headerRow = document.createElement('div');
    headerRow.className = 'calendar-header';

    const timeCorner = document.createElement('div');
    timeCorner.className = 'time-header-cell';
    timeCorner.textContent = 'เวลา';
    headerRow.appendChild(timeCorner);

    for (const day of weekDays) {
      const dayBookings = bookingsByDate.get(day.iso) || [];
      const dayHeader = document.createElement('div');
      dayHeader.className = 'day-header-cell';

      const weekdayEl = document.createElement('div');
      weekdayEl.className = 'day-weekday';
      weekdayEl.textContent = day.weekdayLabel;

      const metaLineEl = document.createElement('div');
      metaLineEl.className = 'day-meta-line';

      const dateEl = document.createElement('span');
      dateEl.textContent = day.shortDate;

      const countPill = document.createElement('span');
      countPill.className = 'day-count-pill';
      countPill.textContent = `${dayBookings.length} รายการ`;

      metaLineEl.append(dateEl, countPill);
      dayHeader.append(weekdayEl, metaLineEl);
      headerRow.appendChild(dayHeader);
    }

    // Body Grid (แกนเวลา 08:00-17:00 + 5 คอลัมน์วัน)
    const bodyGrid = document.createElement('div');
    bodyGrid.className = 'calendar-body';

    const timeAxis = document.createElement('div');
    timeAxis.className = 'time-axis';
    timeAxis.style.height = `${TOTAL_HEIGHT}px`;

    for (let hour = START_HOUR; hour <= END_HOUR; hour += 1) {
      const labelEl = document.createElement('div');
      labelEl.className = 'time-slot-label';
      if (hour === START_HOUR) {
        labelEl.classList.add('is-first');
      }
      labelEl.style.top = `${(hour - START_HOUR) * HOUR_HEIGHT}px`;
      labelEl.textContent = formatHourLabel(hour);
      timeAxis.appendChild(labelEl);
    }
    bodyGrid.appendChild(timeAxis);

    for (const day of weekDays) {
      const dayCol = document.createElement('div');
      dayCol.className = 'day-column';
      dayCol.style.height = `${TOTAL_HEIGHT}px`;
      dayCol.dataset.date = day.iso;

      const dayBookings = bookingsByDate.get(day.iso) || [];
      const positionedBookings = layoutDayBookings(dayBookings);

      for (const item of positionedBookings) {
        if (item.booking.endMin <= DAY_START_MIN || item.booking.startMin >= DAY_END_MIN) {
          continue;
        }
        dayCol.appendChild(createBookingCard(item, themeMap, conflictInfo));
      }

      bodyGrid.appendChild(dayCol);
    }

    container.append(headerRow, bodyGrid);
  }

  function renderMobileSchedule(weekDays, bookings, themeMap, conflictInfo, isFiltered) {
    const container = document.getElementById('mobile-schedule');
    container.textContent = '';

    const bookingsByDate = new Map();
    for (const booking of bookings) {
      if (!bookingsByDate.has(booking.date)) {
        bookingsByDate.set(booking.date, []);
      }
      bookingsByDate.get(booking.date).push(booking);
    }

    for (const day of weekDays) {
      const dayBookings = [...(bookingsByDate.get(day.iso) || [])].sort((a, b) => {
        if (a.startMin !== b.startMin) return a.startMin - b.startMin;
        if (a.endMin !== b.endMin) return a.endMin - b.endMin;
        if (a.room !== b.room) return a.room.localeCompare(b.room, 'th');
        return a.id.localeCompare(b.id, 'th');
      });

      if (isFiltered && dayBookings.length === 0) {
        continue;
      }

      const groupEl = document.createElement('section');
      groupEl.className = 'mobile-day-group';
      groupEl.dataset.date = day.iso;

      const headerEl = document.createElement('div');
      headerEl.className = 'mobile-day-header';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'mobile-day-title';

      const weekdayEl = document.createElement('span');
      weekdayEl.className = 'mobile-day-weekday';
      weekdayEl.textContent = day.weekdayLabel;

      const dateEl = document.createElement('span');
      dateEl.className = 'mobile-day-date';
      dateEl.textContent = day.shortDate;

      titleWrap.append(weekdayEl, dateEl);

      const countEl = document.createElement('span');
      countEl.className = 'mobile-day-count';
      countEl.textContent = `${dayBookings.length} รายการ`;

      headerEl.append(titleWrap, countEl);
      groupEl.appendChild(headerEl);

      if (dayBookings.length === 0) {
        const emptyDayEl = document.createElement('div');
        emptyDayEl.className = 'mobile-day-empty';
        emptyDayEl.textContent = 'ไม่มีรายการจองในวันนี้';
        groupEl.appendChild(emptyDayEl);
      } else {
        const listEl = document.createElement('div');
        listEl.className = 'mobile-day-list';

        for (const booking of dayBookings) {
          const isConflict = conflictInfo.conflictKeys.has(booking.key);
          const overCap = isOverCapacity(booking);
          const capacity = getRoomCapacity(booking.room);
          const themeInfo = themeMap.get(booking.room);

          const cardEl = document.createElement('article');
          cardEl.className = `mobile-booking-card ${
            themeInfo ? themeInfo.className : 'room-theme-0'
          }${isConflict ? ' is-conflict' : ''}${overCap ? ' is-overcap' : ''}`;
          cardEl.dataset.bookingKey = booking.key;

          const topEl = document.createElement('div');
          topEl.className = 'mobile-booking-top';

          const timeEl = document.createElement('span');
          timeEl.className = 'mobile-booking-time';
          timeEl.textContent = `${booking.startTime} – ${booking.endTime} น.`;
          topEl.appendChild(timeEl);

          const badgesEl = createStatusBadges(isConflict, overCap);
          if (badgesEl) {
            topEl.appendChild(badgesEl);
          }

          const roomRowEl = document.createElement('div');
          roomRowEl.className = 'mobile-booking-room-row';

          const roomDotEl = document.createElement('span');
          roomDotEl.className = 'booking-room-dot';
          roomDotEl.setAttribute('aria-hidden', 'true');

          const roomNameEl = document.createElement('span');
          roomNameEl.className = 'mobile-booking-room';
          roomNameEl.textContent = booking.room;

          roomRowEl.append(roomDotEl, roomNameEl);

          const topicEl = document.createElement('div');
          topicEl.className = 'mobile-booking-topic';
          topicEl.textContent = booking.topic;

          const metaParts = [];
          if (booking.id) metaParts.push(booking.id);
          if (booking.department) metaParts.push(booking.department);
          if (booking.attendees !== null) metaParts.push(`${booking.attendees} คน`);

          const metaEl = document.createElement('div');
          metaEl.className = 'mobile-booking-meta';
          metaEl.textContent = metaParts.join(' · ');

          cardEl.append(topEl, roomRowEl, topicEl, metaEl);

          if (isConflict) {
            const relations = conflictInfo.conflictsByKey.get(booking.key) || [];
            if (relations.length > 0) {
              const noteEl = document.createElement('div');
              noteEl.className = 'mobile-booking-conflict-note';
              noteEl.textContent = relations
                .map((rel) => {
                  const otherLabel = rel.otherBooking.id || rel.otherBooking.topic;
                  return `ชนกับ ${otherLabel} (ทับกัน ${rel.overlapStartTime}–${rel.overlapEndTime} น.)`;
                })
                .join(' / ');
              cardEl.appendChild(noteEl);
            }
          }

          if (overCap && capacity !== null) {
            const overcapNoteEl = document.createElement('div');
            overcapNoteEl.className = 'mobile-booking-overcap-note';
            overcapNoteEl.textContent = `เกินความจุ: ผู้เข้าร่วม ${booking.attendees} คน (ห้องรองรับ ${capacity} คน)`;
            cardEl.appendChild(overcapNoteEl);
          }

          attachCardInteraction(cardEl, booking, isConflict, overCap);
          listEl.appendChild(cardEl);
        }

        groupEl.appendChild(listEl);
      }

      container.appendChild(groupEl);
    }
  }

  let highlightTimerId = null;

  function highlightConflictingCards(keys) {
    if (highlightTimerId) {
      window.clearTimeout(highlightTimerId);
      highlightTimerId = null;
    }

    document
      .querySelectorAll('.booking-card.is-highlighted, .mobile-booking-card.is-highlighted')
      .forEach((el) => {
        el.classList.remove('is-highlighted');
      });

    const isMobileViewport = window.matchMedia('(max-width: 719px)').matches;
    const selectorPrefix = isMobileViewport ? '.mobile-booking-card' : '.booking-card';

    const targets = [];
    for (const key of keys) {
      const card = document.querySelector(
        `${selectorPrefix}[data-booking-key="${CSS.escape(key)}"]`
      );
      if (card) {
        card.classList.add('is-highlighted');
        targets.push(card);
      }
    }

    if (targets.length > 0) {
      targets[0].scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      highlightTimerId = window.setTimeout(() => {
        targets.forEach((el) => el.classList.remove('is-highlighted'));
        highlightTimerId = null;
      }, 2400);
    }
  }

  function createConflictBookingLine(booking) {
    const lineEl = document.createElement('div');
    lineEl.className = 'conflict-booking-line';

    const idTag = document.createElement('span');
    idTag.className = 'booking-id-tag';
    idTag.textContent = booking.id || '-';

    const timeEl = document.createElement('span');
    timeEl.className = 'conflict-booking-time';
    timeEl.textContent = `${booking.startTime}–${booking.endTime} น.`;

    const topicEl = document.createElement('span');
    topicEl.className = 'conflict-booking-topic';
    topicEl.textContent = booking.topic;

    lineEl.append(idTag, timeEl, topicEl);

    if (booking.department) {
      const deptEl = document.createElement('span');
      deptEl.className = 'conflict-booking-dept';
      deptEl.textContent = `(${booking.department})`;
      lineEl.appendChild(deptEl);
    }

    return lineEl;
  }

  function renderConflictList(conflictPairs, themeMap, isFiltered) {
    const sectionEl = document.getElementById('conflict-section');
    const countBadgeEl = document.getElementById('conflict-section-count');
    const listContainerEl = document.getElementById('conflict-list');

    countBadgeEl.textContent = `${conflictPairs.length} คู่`;
    listContainerEl.textContent = '';

    if (conflictPairs.length === 0) {
      sectionEl.classList.add('is-empty');
      const emptyEl = document.createElement('div');
      emptyEl.className = 'conflict-empty-state';
      emptyEl.textContent = isFiltered
        ? 'ไม่พบคู่รายการที่เวลาชนกันตามเงื่อนไขที่กรอง'
        : 'ไม่พบรายการจองห้องประชุมที่เวลาชนกันในสัปดาห์นี้';
      listContainerEl.appendChild(emptyEl);
      return;
    }

    sectionEl.classList.remove('is-empty');

    const tableEl = document.createElement('table');
    tableEl.className = 'conflict-table';

    const theadEl = document.createElement('thead');
    const headerRow = document.createElement('tr');
    const headers = ['ลำดับ', 'วันที่', 'ห้อง', 'เลขที่จองทั้งสองรายการ', 'ช่วงเวลาที่ทับกัน'];
    for (const title of headers) {
      const thEl = document.createElement('th');
      thEl.textContent = title;
      headerRow.appendChild(thEl);
    }
    theadEl.appendChild(headerRow);

    const tbodyEl = document.createElement('tbody');

    conflictPairs.forEach((pair, index) => {
      const trEl = document.createElement('tr');
      trEl.title = 'คลิกเพื่อดูตำแหน่งของคู่รายการนี้บนตาราง';
      trEl.addEventListener('click', () => {
        highlightConflictingCards([pair.first.key, pair.second.key]);
      });

      const idxTd = document.createElement('td');
      idxTd.className = 'conflict-index';
      idxTd.textContent = String(index + 1);

      const dateTd = document.createElement('td');
      const dateMain = document.createElement('div');
      dateMain.className = 'conflict-date-main';
      dateMain.textContent = formatDateWithWeekday(pair.date);
      const dateIso = document.createElement('div');
      dateIso.className = 'conflict-date-iso';
      dateIso.textContent = pair.date;
      dateTd.append(dateMain, dateIso);

      const roomTd = document.createElement('td');
      const themeInfo = themeMap.get(pair.room);
      const roomChip = document.createElement('span');
      roomChip.className = `conflict-room-chip ${themeInfo ? themeInfo.className : 'room-theme-0'}`;

      const roomDot = document.createElement('span');
      roomDot.className = 'conflict-room-dot';
      roomDot.setAttribute('aria-hidden', 'true');

      const roomText = document.createElement('span');
      roomText.textContent = pair.room;

      roomChip.append(roomDot, roomText);
      roomTd.appendChild(roomChip);

      const pairTd = document.createElement('td');
      const pairWrap = document.createElement('div');
      pairWrap.className = 'conflict-pair-cell';
      pairWrap.append(
        createConflictBookingLine(pair.first),
        createConflictBookingLine(pair.second)
      );
      pairTd.appendChild(pairWrap);

      const overlapTd = document.createElement('td');
      const overlapPill = document.createElement('div');
      overlapPill.className = 'overlap-pill';

      const overlapRange = document.createElement('span');
      overlapRange.textContent = `${pair.overlapStartTime} – ${pair.overlapEndTime} น.`;

      const overlapDuration = document.createElement('span');
      overlapDuration.className = 'overlap-duration';
      overlapDuration.textContent = `ทับกัน ${formatDurationThai(pair.overlapDurationMin)}`;

      overlapPill.append(overlapRange, overlapDuration);
      overlapTd.appendChild(overlapPill);

      trEl.append(idxTd, dateTd, roomTd, pairTd, overlapTd);
      tbodyEl.appendChild(trEl);
    });

    tableEl.append(theadEl, tbodyEl);
    listContainerEl.appendChild(tableEl);
  }

  const appState = {
    allBookings: [],
    weekDays: [],
    allRooms: [],
    allDepartments: [],
    roomThemeMap: new Map(),
    baseConflictInfo: null,
    filters: {
      room: 'all',
      department: 'all',
      onlyConflicts: false,
    },
  };

  function populateFilterOptions(rooms, departments) {
    const roomSelect = document.getElementById('filter-room');
    const deptSelect = document.getElementById('filter-department');

    roomSelect.textContent = '';
    const allRoomOpt = document.createElement('option');
    allRoomOpt.value = 'all';
    allRoomOpt.textContent = 'ทุกห้อง';
    roomSelect.appendChild(allRoomOpt);

    for (const roomName of rooms) {
      const opt = document.createElement('option');
      opt.value = roomName;
      opt.textContent = roomName;
      roomSelect.appendChild(opt);
    }

    deptSelect.textContent = '';
    const allDeptOpt = document.createElement('option');
    allDeptOpt.value = 'all';
    allDeptOpt.textContent = 'ทุกหน่วยงาน';
    deptSelect.appendChild(allDeptOpt);

    for (const deptName of departments) {
      const opt = document.createElement('option');
      opt.value = deptName;
      opt.textContent = deptName;
      deptSelect.appendChild(opt);
    }
  }

  function buildActiveFilterDescription(filters) {
    const parts = [];
    if (filters.room !== 'all') parts.push(filters.room);
    if (filters.department !== 'all') parts.push(filters.department);
    if (filters.onlyConflicts) parts.push('เฉพาะรายการที่ชน');
    return parts.length > 0
      ? `เงื่อนไขที่เลือก: ${parts.join(' · ')} — ลองปรับตัวกรองหรือกดล้างตัวกรองเพื่อดูรายการทั้งหมด`
      : 'ลองปรับเปลี่ยนเงื่อนไขการกรองเพื่อดูรายการทั้งหมด';
  }

  function applyFiltersAndRender() {
    const {
      allBookings,
      weekDays,
      allRooms,
      roomThemeMap,
      baseConflictInfo,
      filters,
    } = appState;

    const isFiltered =
      filters.room !== 'all' ||
      filters.department !== 'all' ||
      filters.onlyConflicts;

    const filteredBookings = allBookings.filter((booking) => {
      if (filters.room !== 'all' && booking.room !== filters.room) {
        return false;
      }
      if (filters.department !== 'all' && booking.department !== filters.department) {
        return false;
      }
      if (filters.onlyConflicts && !baseConflictInfo.conflictKeys.has(booking.key)) {
        return false;
      }
      return true;
    });

    const filteredKeySet = new Set(filteredBookings.map((item) => item.key));
    const filteredConflictPairs = baseConflictInfo.conflictPairs.filter(
      (pair) => filteredKeySet.has(pair.first.key) || filteredKeySet.has(pair.second.key)
    );
    const filteredConflictKeys = new Set();
    for (const booking of filteredBookings) {
      if (baseConflictInfo.conflictKeys.has(booking.key)) {
        filteredConflictKeys.add(booking.key);
      }
    }

    const filteredConflictInfo = {
      conflictPairs: filteredConflictPairs,
      conflictKeys: filteredConflictKeys,
      conflictsByKey: baseConflictInfo.conflictsByKey,
    };

    // ซิงก์สถานะแถบตัวกรอง
    document.getElementById('filter-room').value = filters.room;
    document.getElementById('filter-department').value = filters.department;
    document
      .getElementById('filter-conflict-only')
      .setAttribute('aria-pressed', String(filters.onlyConflicts));
    document.getElementById('filter-reset').disabled = !isFiltered;

    const summaryEl = document.getElementById('filter-summary');
    if (isFiltered) {
      summaryEl.textContent = `กำลังแสดง ${filteredBookings.length.toLocaleString('th-TH')} จาก ${allBookings.length.toLocaleString('th-TH')} รายการ`;
      summaryEl.classList.add('is-filtered');
    } else {
      summaryEl.textContent = `กำลังแสดงทั้งหมด ${allBookings.length.toLocaleString('th-TH')} รายการ`;
      summaryEl.classList.remove('is-filtered');
    }

    // อัปเดตการ์ดสรุป หัวข้อ/คำอธิบายสี ตาราง และรายการคู่ที่ชนทั้งหมด
    renderSummaryCards(
      filteredBookings,
      allRooms,
      roomThemeMap,
      filteredConflictInfo,
      isFiltered
    );
    renderHeader(weekDays, allRooms, roomThemeMap, filteredBookings, isFiltered);

    const calendarEmptyEl = document.getElementById('calendar-empty');
    const calendarEmptyDescEl = document.getElementById('calendar-empty-desc');
    const calendarScrollEl = document.getElementById('calendar-scroll');
    const mobileScheduleEl = document.getElementById('mobile-schedule');

    if (filteredBookings.length === 0) {
      calendarEmptyDescEl.textContent = buildActiveFilterDescription(filters);
      calendarEmptyEl.classList.remove('is-hidden');
      calendarScrollEl.classList.add('is-hidden');
      mobileScheduleEl.classList.add('is-hidden');
    } else {
      calendarEmptyEl.classList.add('is-hidden');
      calendarScrollEl.classList.remove('is-hidden');
      mobileScheduleEl.classList.remove('is-hidden');
      renderWeeklyCalendar(weekDays, filteredBookings, roomThemeMap, filteredConflictInfo);
      renderMobileSchedule(
        weekDays,
        filteredBookings,
        roomThemeMap,
        filteredConflictInfo,
        isFiltered
      );
    }

    renderConflictList(filteredConflictPairs, roomThemeMap, isFiltered);
  }

  function resetFilters() {
    appState.filters.room = 'all';
    appState.filters.department = 'all';
    appState.filters.onlyConflicts = false;
    applyFiltersAndRender();
  }

  function bindFilterEvents() {
    const roomSelect = document.getElementById('filter-room');
    const deptSelect = document.getElementById('filter-department');
    const conflictToggleBtn = document.getElementById('filter-conflict-only');
    const resetBtn = document.getElementById('filter-reset');
    const emptyResetBtn = document.getElementById('empty-reset-btn');

    roomSelect.addEventListener('change', (event) => {
      appState.filters.room = event.target.value;
      applyFiltersAndRender();
    });

    deptSelect.addEventListener('change', (event) => {
      appState.filters.department = event.target.value;
      applyFiltersAndRender();
    });

    conflictToggleBtn.addEventListener('click', () => {
      appState.filters.onlyConflicts = !appState.filters.onlyConflicts;
      applyFiltersAndRender();
    });

    resetBtn.addEventListener('click', resetFilters);
    emptyResetBtn.addEventListener('click', resetFilters);
  }

  let modalTriggerEl = null;

  function openBookingModal(booking, triggerEl) {
    const modalEl = document.getElementById('booking-modal');
    const badgesEl = document.getElementById('modal-badges');
    const titleEl = document.getElementById('modal-title');
    const alertsEl = document.getElementById('modal-alerts');
    const idEl = document.getElementById('detail-id');
    const topicEl = document.getElementById('detail-topic');
    const deptEl = document.getElementById('detail-department');
    const roomEl = document.getElementById('detail-room');
    const datetimeEl = document.getElementById('detail-datetime');
    const attendeesEl = document.getElementById('detail-attendees');

    const conflictInfo = appState.baseConflictInfo;
    const isConflict = Boolean(conflictInfo && conflictInfo.conflictKeys.has(booking.key));
    const overCap = isOverCapacity(booking);
    const capacity = getRoomCapacity(booking.room);
    const themeInfo = appState.roomThemeMap.get(booking.room);

    modalTriggerEl = triggerEl || document.activeElement;
    titleEl.textContent = booking.topic || 'รายละเอียดการจอง';

    // ป้ายสถานะในหัว Modal (มีข้อความกำกับชัดเจน)
    badgesEl.textContent = '';
    if (isConflict) {
      const conflictBadge = document.createElement('span');
      conflictBadge.className = 'conflict-badge';
      conflictBadge.textContent = 'ชน';
      badgesEl.appendChild(conflictBadge);
    }
    if (overCap) {
      const capBadge = document.createElement('span');
      capBadge.className = 'capacity-badge';
      capBadge.textContent = 'เกินความจุ';
      badgesEl.appendChild(capBadge);
    }

    // กล่องแจ้งเตือนรายละเอียดสถานะ
    alertsEl.textContent = '';
    if (isConflict) {
      const relations = conflictInfo.conflictsByKey.get(booking.key) || [];
      const alertBox = document.createElement('div');
      alertBox.className = 'modal-alert modal-alert-conflict';

      const alertTitle = document.createElement('div');
      alertTitle.className = 'modal-alert-title';
      alertTitle.textContent = 'สถานะ: ชน — เวลาซ้อนทับกับรายการอื่นในห้องเดียวกัน';
      alertBox.appendChild(alertTitle);

      for (const rel of relations) {
        const line = document.createElement('div');
        const other = rel.otherBooking;
        line.textContent = `• ชนกับ ${other.id || '-'} (${other.topic}) เวลา ${other.startTime}–${other.endTime} น. · ทับกันช่วง ${rel.overlapStartTime}–${rel.overlapEndTime} น.`;
        alertBox.appendChild(line);
      }
      alertsEl.appendChild(alertBox);
    }

    if (overCap && capacity !== null) {
      const excess = booking.attendees - capacity;
      const alertBox = document.createElement('div');
      alertBox.className = 'modal-alert modal-alert-overcap';

      const alertTitle = document.createElement('div');
      alertTitle.className = 'modal-alert-title';
      alertTitle.textContent = 'สถานะ: เกินความจุ — ผู้เข้าร่วมเกินจำนวนที่ห้องรองรับ';
      alertBox.appendChild(alertTitle);

      const line = document.createElement('div');
      line.textContent = `จำนวนผู้เข้าร่วม ${booking.attendees} คน เกินความจุของ${booking.room} (รองรับ ${capacity} คน เกินมา ${excess} คน)`;
      alertBox.appendChild(line);
      alertsEl.appendChild(alertBox);
    }

    // รายละเอียดครบทั้ง 6 ช่อง
    idEl.textContent = booking.id || '-';
    topicEl.textContent = booking.topic || '-';
    deptEl.textContent = booking.department || '-';

    roomEl.textContent = '';
    const roomChip = document.createElement('span');
    roomChip.className = `conflict-room-chip ${themeInfo ? themeInfo.className : 'room-theme-0'}`;
    const roomDot = document.createElement('span');
    roomDot.className = 'conflict-room-dot';
    roomDot.setAttribute('aria-hidden', 'true');
    const roomNameSpan = document.createElement('span');
    roomNameSpan.textContent =
      capacity !== null ? `${booking.room} (ความจุ ${capacity} คน)` : booking.room;
    roomChip.append(roomDot, roomNameSpan);
    roomEl.appendChild(roomChip);

    const durationText = formatDurationThai(booking.endMin - booking.startMin);
    datetimeEl.textContent = `${formatDateWithWeekday(booking.date)} (${booking.date}) · เวลา ${booking.startTime} – ${booking.endTime} น. (${durationText})`;

    attendeesEl.textContent = '';
    if (booking.attendees !== null) {
      const countSpan = document.createElement('span');
      if (overCap && capacity !== null) {
        countSpan.className = 'detail-attendees-overcap';
        countSpan.textContent = `${booking.attendees} คน (เกินความจุ ${capacity} คน อยู่ ${booking.attendees - capacity} คน)`;
      } else if (capacity !== null) {
        countSpan.textContent = `${booking.attendees} คน (ความจุห้อง ${capacity} คน)`;
      } else {
        countSpan.textContent = `${booking.attendees} คน`;
      }
      attendeesEl.appendChild(countSpan);
    } else {
      attendeesEl.textContent = '-';
    }

    modalEl.classList.remove('is-hidden');
    document.body.style.overflow = 'hidden';
    document.getElementById('modal-close-btn').focus();
  }

  function closeBookingModal() {
    const modalEl = document.getElementById('booking-modal');
    if (modalEl.classList.contains('is-hidden')) return;

    modalEl.classList.add('is-hidden');
    document.body.style.overflow = '';

    if (modalTriggerEl && typeof modalTriggerEl.focus === 'function') {
      modalTriggerEl.focus();
    }
    modalTriggerEl = null;
  }

  function bindModalEvents() {
    const modalEl = document.getElementById('booking-modal');
    const closeBtn = document.getElementById('modal-close-btn');
    const footerCloseBtn = document.getElementById('modal-footer-close');

    closeBtn.addEventListener('click', closeBookingModal);
    footerCloseBtn.addEventListener('click', closeBookingModal);

    modalEl.addEventListener('click', (event) => {
      if (event.target === modalEl) {
        closeBookingModal();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (modalEl.classList.contains('is-hidden')) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closeBookingModal();
        return;
      }

      if (event.key === 'Tab') {
        const focusables = modalEl.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;

        const firstEl = focusables[0];
        const lastEl = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === firstEl) {
          event.preventDefault();
          lastEl.focus();
        } else if (!event.shiftKey && document.activeElement === lastEl) {
          event.preventDefault();
          firstEl.focus();
        }
      }
    });
  }

  function showStatus(message, isError = false) {
    const banner = document.getElementById('status-banner');
    banner.textContent = message;
    banner.classList.remove('is-hidden', 'is-error');
    if (isError) {
      banner.classList.add('is-error');
    }
  }

  function hideStatus() {
    const banner = document.getElementById('status-banner');
    banner.classList.add('is-hidden');
  }

  function init() {
    bindFilterEvents();
    bindModalEvents();

    if (typeof Papa === 'undefined') {
      showStatus(
        'ไม่สามารถโหลดไลบรารี PapaParse จาก CDN ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วรีเฟรชหน้าเว็บ',
        true
      );
      return;
    }

    Papa.parse(CSV_PATH, {
      download: true,
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => header.trim(),
      transform: (value) => value.trim(),
      complete: (results) => {
        if (results.errors && results.errors.length > 0 && (!results.data || results.data.length === 0)) {
          showStatus(
            `เกิดข้อผิดพลาดในการอ่านไฟล์ ${CSV_PATH}: ${results.errors[0].message}`,
            true
          );
          return;
        }

        const bookings = normalizeRows(results.data || []);
        if (bookings.length === 0) {
          showStatus('ไม่พบรายการจองห้องประชุมในไฟล์ room-bookings.csv', true);
          return;
        }

        const weekDays = buildWeekDays(bookings);
        const { rooms, themeMap } = buildRoomThemeMap(bookings);
        const departments = Array.from(
          new Set(bookings.map((item) => item.department).filter(Boolean))
        ).sort((a, b) => a.localeCompare(b, 'th'));
        const baseConflictInfo = detectConflicts(bookings);

        appState.allBookings = bookings;
        appState.weekDays = weekDays;
        appState.allRooms = rooms;
        appState.allDepartments = departments;
        appState.roomThemeMap = themeMap;
        appState.baseConflictInfo = baseConflictInfo;

        populateFilterOptions(rooms, departments);
        applyFiltersAndRender();
        hideStatus();
      },
      error: () => {
        showStatus(
          'ไม่สามารถโหลดไฟล์ room-bookings.csv ได้ กรุณาเปิดผ่านเว็บเซิร์ฟเวอร์ เช่น คำสั่ง npx serve ในโฟลเดอร์นี้',
          true
        );
      },
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
