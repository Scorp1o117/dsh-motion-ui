// Shared chart preset vocabulary. This module is pure data + normalization: the
// Host validates and renders static fallbacks from it, and the sandbox runtime
// imports the same defaults, so the tool, catalog and iframe never drift.
const DSH = message => new Error(`DSH UI: ${message}`);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const MAX = 1e12;
const text = (value, fallback, at, max = 256) => {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw DSH(`${at} must be non-empty text of at most ${max} characters`);
  return value;
};
const optionalText = (value, fallback, at, max = 256) => {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || value.length > max) throw DSH(`${at} must be text of at most ${max} characters`);
  return value;
};
const number = (value, fallback, at, min = -MAX, max = MAX, integer = false) => {
  if (value === undefined) return fallback;
  if (!finite(value) || value < min || value > max || (integer && !Number.isInteger(value))) throw DSH(`${at} must be a ${integer ? 'whole ' : ''}number in ${min}..${max}`);
  return value;
};
const boolean = (value, fallback, at) => {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw DSH(`${at} must be boolean`);
  return value;
};
const keys = (value, allowed, at) => {
  if (!object(value)) throw DSH(`${at} must be an object`);
  for (const key of Object.keys(value)) if (!allowed.includes(key)) throw DSH(`unknown ${at} field ${key}; supported fields: ${allowed.join(', ')}`);
  return value;
};
const array = (value, at, min, max) => {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw DSH(`${at} must be a direct array of ${min}..${max} entries`);
  return value;
};
const pairs = (value, fallback, at, min = 2, max = 16) => {
  if (value === undefined) return fallback;
  return array(value, at, min, max).map((item, index) => {
    keys(item, ['label', 'value'], `${at}[${index}]`);
    return {label: text(item.label, undefined, `${at}[${index}].label`, 32), value: number(item.value, undefined, `${at}[${index}].value`, -MAX, MAX)};
  });
};
const numbers = (value, fallback, at, min, max) => value === undefined ? fallback : array(value, at, min, max).map((entry, index) => number(entry, undefined, `${at}[${index}]`));
const monthItems = values => values.map((value, index) => ({label: `${index + 1}月`, value}));
const months = Array.from({length: 8}, (_, index) => `${index + 1}月`);

// Deterministic sample data; every label says "示例" so a model cannot mistake
// it for measured facts. The model replaces labels/values with real supplied data.
export const CHART_PRESETS = Object.freeze([
  {
    id: 'kpi-count-up', name: 'KPI 滚动计数', category: '核心指标',
    description: '营收卡片数字在 0.8 秒内缓动滚到目标值，停稳后弹入环比增长徽章。',
    dataKeys: ['label', 'value', 'prefix', 'suffix', 'decimals', 'delta', 'deltaLabel', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'kpi-count-up data');
      return {
        label: text(input.label, '示例营收', 'kpi-count-up.label', 40),
        value: number(input.value, 128400, 'kpi-count-up.value'),
        prefix: optionalText(input.prefix, '¥', 'kpi-count-up.prefix', 8),
        suffix: optionalText(input.suffix, '', 'kpi-count-up.suffix', 8),
        decimals: number(input.decimals, 0, 'kpi-count-up.decimals', 0, 6, true),
        delta: number(input.delta, 12.4, 'kpi-count-up.delta', -1000, 1000),
        deltaLabel: optionalText(input.deltaLabel, '环比', 'kpi-count-up.deltaLabel', 16),
        caption: text(input.caption, '示例数据，不是真实报表。', 'kpi-count-up.caption', 160)
      };
    }
  },
  {
    id: 'split-flap', name: '机械翻牌计分', category: '核心指标',
    description: '实时在线人数每位数字放在独立黑框中纵向滚动切换。',
    dataKeys: ['label', 'value', 'digits', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'split-flap data');
      const value = number(input.value, 12845, 'split-flap.value', 0, MAX, true);
      const minimum = String(Math.max(1, Math.round(value))).length;
      return {
        label: text(input.label, '示例实时在线', 'split-flap.label', 40),
        value,
        digits: number(input.digits, Math.max(3, minimum), 'split-flap.digits', 1, 12, true),
        caption: text(input.caption, '每位数字独立滚动；示例数据。', 'split-flap.caption', 160)
      };
    }
  },
  {
    id: 'kpi-sparkline', name: '微缩趋势指标卡', category: '核心指标',
    description: '大数字下方紧跟无坐标轴迷你折线，末尾加呼吸圆点。',
    dataKeys: ['label', 'value', 'prefix', 'suffix', 'delta', 'spark', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'kpi-sparkline data');
      return {
        label: text(input.label, '示例活跃度', 'kpi-sparkline.label', 40),
        value: number(input.value, 8642, 'kpi-sparkline.value'),
        prefix: optionalText(input.prefix, '', 'kpi-sparkline.prefix', 8),
        suffix: optionalText(input.suffix, '', 'kpi-sparkline.suffix', 8),
        delta: number(input.delta, 8.6, 'kpi-sparkline.delta', -1000, 1000),
        spark: numbers(input.spark, [12, 15, 14, 18, 21, 19, 26, 31, 29, 36, 41, 39, 46], 'kpi-sparkline.spark', 2, 40),
        caption: text(input.caption, '迷你折线只表达趋势；示例数据。', 'kpi-sparkline.caption', 160)
      };
    }
  },
  {
    id: 'arc-gauge', name: '仪表盘指针扫掠', category: '核心指标',
    description: '健康度评分使用半圆弧进度，与指针同步弹性摆到目标刻度。',
    dataKeys: ['label', 'value', 'min', 'max', 'unit', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'arc-gauge data');
      const min = number(input.min, 0, 'arc-gauge.min');
      const max = number(input.max, 100, 'arc-gauge.max');
      if (max <= min) throw DSH('arc-gauge.max must be greater than min');
      return {
        label: text(input.label, '示例健康度', 'arc-gauge.label', 40),
        value: number(input.value, 82, 'arc-gauge.value', min, max),
        min, max,
        unit: text(input.unit, '分', 'arc-gauge.unit', 12),
        caption: text(input.caption, '半圆仪表与指针同步；示例数据。', 'arc-gauge.caption', 160)
      };
    }
  },
  {
    id: 'segmented-ratio', name: '多段占比条', category: '核心指标',
    description: '存储分布各分类按比例从左到右逐段铺开，下方图例对齐。',
    dataKeys: ['label', 'unit', 'items', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'segmented-ratio data');
      const items = pairs(input.items, [
        {label: '文档', value: 48}, {label: '图片', value: 26}, {label: '视频', value: 18}, {label: '其他', value: 8}
      ], 'segmented-ratio.items', 2, 12);
      if (items.some(item => item.value < 0) || items.reduce((sum, item) => sum + item.value, 0) <= 0) throw DSH('segmented-ratio.items values must be non-negative and sum above zero');
      return {label: text(input.label, '示例存储分布', 'segmented-ratio.label', 40), unit: text(input.unit, 'GB', 'segmented-ratio.unit', 12), items, caption: text(input.caption, '按比例铺开，图例与分段对齐；示例数据。', 'segmented-ratio.caption', 160)};
    }
  },
  {
    id: 'staggered-bars', name: '交错生长柱状图', category: '柱状对比',
    description: '月度业绩各柱错峰 60ms 弹性升起，高亮峰值柱并标数值。',
    dataKeys: ['label', 'unit', 'items', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'staggered-bars data');
      return {label: text(input.label, '示例月度业绩', 'staggered-bars.label', 40), unit: text(input.unit, '万元', 'staggered-bars.unit', 12), items: pairs(input.items, monthItems([48, 56, 61, 54, 72, 68, 83, 77]), 'staggered-bars.items', 2, 16), caption: text(input.caption, '峰值柱高亮；示例数据。', 'staggered-bars.caption', 160)};
    }
  },
  {
    id: 'threshold-bars', name: '目标虚线达标变色', category: '柱状对比',
    description: '先画水平虚线目标线，超过目标的柱子自动切高亮色。',
    dataKeys: ['label', 'unit', 'target', 'items', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'threshold-bars data');
      return {label: text(input.label, '示例目标达成', 'threshold-bars.label', 40), unit: text(input.unit, '件', 'threshold-bars.unit', 12), target: number(input.target, 70, 'threshold-bars.target', -MAX, MAX), items: pairs(input.items, [{label: 'A', value: 52}, {label: 'B', value: 64}, {label: 'C', value: 71}, {label: 'D', value: 58}, {label: 'E', value: 82}, {label: 'F', value: 76}, {label: 'G', value: 91}], 'threshold-bars.items', 2, 16), caption: text(input.caption, '虚线为目标线，越线柱高亮；示例数据。', 'threshold-bars.caption', 160)};
    }
  },
  {
    id: 'bar-race', name: '动态排名竞赛条', category: '柱状对比',
    description: '横向条随数据拉长并平滑上下交换名次，第一名高亮。',
    dataKeys: ['label', 'unit', 'frames', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'bar-race data');
      const frames = input.frames === undefined ? [
        [{label: '产品 A', value: 42}, {label: '产品 B', value: 36}, {label: '产品 C', value: 28}, {label: '产品 D', value: 19}],
        [{label: '产品 B', value: 55}, {label: '产品 A', value: 47}, {label: '产品 D', value: 38}, {label: '产品 C', value: 25}],
        [{label: '产品 D', value: 68}, {label: '产品 B', value: 57}, {label: '产品 C', value: 49}, {label: '产品 A', value: 41}]
      ] : array(input.frames, 'bar-race.frames', 2, 6).map((frame, index) => pairs(frame, undefined, `bar-race.frames[${index}]`, 3, 10));
      const labels = [...new Set(frames.flat().map(item => item.label))];
      return {label: text(input.label, '示例份额竞赛', 'bar-race.label', 40), unit: text(input.unit, '%', 'bar-race.unit', 12), frames, labels, caption: text(input.caption, '名次随三个示例帧平滑交换；示例数据。', 'bar-race.caption', 160)};
    }
  },
  {
    id: 'yoy-ghost', name: '同比虚线叠影对比', category: '柱状对比',
    description: '去年用虚线空心轮廓留底，今年实心柱叠加升起。',
    dataKeys: ['label', 'unit', 'current', 'previous', 'currentLabel', 'previousLabel', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'yoy-ghost data');
      return {label: text(input.label, '示例同比对比', 'yoy-ghost.label', 40), unit: text(input.unit, '万元', 'yoy-ghost.unit', 12), current: pairs(input.current, monthItems([64, 72, 85, 91, 78]), 'yoy-ghost.current', 2, 16), previous: pairs(input.previous, monthItems([58, 61, 70, 76, 70]), 'yoy-ghost.previous', 2, 16), currentLabel: text(input.currentLabel, '今年', 'yoy-ghost.currentLabel', 16), previousLabel: text(input.previousLabel, '去年', 'yoy-ghost.previousLabel', 16), caption: text(input.caption, '虚线空心为去年同期；示例数据。', 'yoy-ghost.caption', 160)};
    }
  },
  {
    id: 'stacked-bars', name: '分组堆叠柱状图', category: '柱状对比',
    description: '各业务线从下往上逐层堆叠，悬停高亮单层明细。',
    dataKeys: ['label', 'unit', 'categories', 'items', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'stacked-bars data');
      const categories = input.categories === undefined ? ['订阅', '增值', '服务'] : array(input.categories, 'stacked-bars.categories', 2, 5).map((entry, index) => text(entry, undefined, `stacked-bars.categories[${index}]`, 20));
      const source = input.items === undefined ? [
        {label: 'Q1', segments: [18, 9, 6]}, {label: 'Q2', segments: [24, 11, 8]}, {label: 'Q3', segments: [29, 14, 9]}, {label: 'Q4', segments: [35, 17, 12]}
      ] : array(input.items, 'stacked-bars.items', 2, 12);
      const items = source.map((item, index) => {
        keys(item, ['label', 'segments'], `stacked-bars.items[${index}]`);
        const segments = array(item.segments, `stacked-bars.items[${index}].segments`, categories.length, categories.length).map((entry, segment) => number(entry, undefined, `stacked-bars.items[${index}].segments[${segment}]`, 0, MAX));
        return {label: text(item.label, undefined, `stacked-bars.items[${index}].label`, 24), segments};
      });
      return {label: text(input.label, '示例业务构成', 'stacked-bars.label', 40), unit: text(input.unit, '万元', 'stacked-bars.unit', 12), categories, items, caption: text(input.caption, '悬停单层查看明细；示例数据。', 'stacked-bars.caption', 160)};
    }
  },
  {
    id: 'path-draw', name: '单线描边渐现', category: '折线趋势',
    description: '增长曲线从左向右连续画出，下方同步淡入半透明渐变填充。',
    dataKeys: ['label', 'unit', 'items', 'area', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'path-draw data');
      return {label: text(input.label, '示例增长曲线', 'path-draw.label', 40), unit: text(input.unit, '单', 'path-draw.unit', 12), items: pairs(input.items, monthItems([22, 28, 26, 35, 41, 47, 54, 61]), 'path-draw.items', 2, 40), area: boolean(input.area, true, 'path-draw.area'), caption: text(input.caption, '线条从左到右描绘，渐变随后淡入；示例数据。', 'path-draw.caption', 160)};
    }
  },
  {
    id: 'spotlight-multi-line', name: '焦点曲线突出', category: '折线趋势',
    description: '核心指标加粗高亮，其余参考线压成低透明灰线。',
    dataKeys: ['label', 'unit', 'x', 'series', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'spotlight-multi-line data');
      const x = input.x === undefined ? months : array(input.x, 'spotlight-multi-line.x', 2, 40).map((entry, index) => text(entry, undefined, `spotlight-multi-line.x[${index}]`, 16));
      const source = input.series === undefined ? [
        {label: '核心指标', values: [24, 31, 29, 42, 48, 56, 61, 72], spotlight: true},
        {label: '参考 A', values: [20, 24, 25, 31, 34, 38, 41, 45]},
        {label: '参考 B', values: [28, 27, 33, 36, 40, 44, 49, 52]}
      ] : array(input.series, 'spotlight-multi-line.series', 1, 5);
      const series = source.map((entry, index) => {
        keys(entry, ['label', 'values', 'spotlight'], `spotlight-multi-line.series[${index}]`);
        return {label: text(entry.label, undefined, `spotlight-multi-line.series[${index}].label`, 24), values: numbers(entry.values, undefined, `spotlight-multi-line.series[${index}].values`, x.length, x.length), spotlight: boolean(entry.spotlight, false, `spotlight-multi-line.series[${index}].spotlight`)};
      });
      if (!series.some(entry => entry.spotlight)) series[0].spotlight = true;
      return {label: text(input.label, '示例核心趋势', 'spotlight-multi-line.label', 40), unit: text(input.unit, '指数', 'spotlight-multi-line.unit', 12), x, series, caption: text(input.caption, '核心曲线加粗，其余作参考；示例数据。', 'spotlight-multi-line.caption', 160)};
    }
  },
  {
    id: 'crosshair-tooltip', name: '联动十字浮标', category: '折线趋势',
    description: '沿曲线滑动竖向参考线，自动吸附最近数据点并实时刷新浮窗。',
    dataKeys: ['label', 'unit', 'x', 'series', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'crosshair-tooltip data');
      const x = input.x === undefined ? months : array(input.x, 'crosshair-tooltip.x', 2, 40).map((entry, index) => text(entry, undefined, `crosshair-tooltip.x[${index}]`, 16));
      const source = input.series === undefined ? [
        {label: '访问量', values: [32, 41, 38, 52, 49, 63, 71, 68]},
        {label: '转化量', values: [12, 16, 15, 21, 20, 27, 31, 29]}
      ] : array(input.series, 'crosshair-tooltip.series', 1, 4);
      const series = source.map((entry, index) => {
        keys(entry, ['label', 'values'], `crosshair-tooltip.series[${index}]`);
        return {label: text(entry.label, undefined, `crosshair-tooltip.series[${index}].label`, 24), values: numbers(entry.values, undefined, `crosshair-tooltip.series[${index}].values`, x.length, x.length)};
      });
      return {label: text(input.label, '示例联动十字线', 'crosshair-tooltip.label', 40), unit: text(input.unit, '次', 'crosshair-tooltip.unit', 12), x, series, caption: text(input.caption, '悬停或左右方向键吸附最近点；示例数据。', 'crosshair-tooltip.caption', 160)};
    }
  },
  {
    id: 'waterfall', name: '瀑布增减拆解', category: '折线趋势',
    description: '增项绿柱上推、减项红柱回落，用虚线依次衔接至期末汇总柱。',
    dataKeys: ['label', 'unit', 'items', 'totalLabel', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'waterfall data');
      return {label: text(input.label, '示例增减拆解', 'waterfall.label', 40), unit: text(input.unit, '万元', 'waterfall.unit', 12), items: pairs(input.items, [{label: '期初', value: 120}, {label: '新增收入', value: 80}, {label: '退款', value: -35}, {label: '续费', value: 56}, {label: '成本', value: -48}, {label: '其他', value: 12}], 'waterfall.items', 2, 12), totalLabel: text(input.totalLabel, '期末', 'waterfall.totalLabel', 16), caption: text(input.caption, '绿增红减，虚线衔接；示例数据。', 'waterfall.caption', 160)};
    }
  },
  {
    id: 'live-pulse', name: '实时心跳波形', category: '折线趋势',
    description: '接口延迟曲线像示波器一样持续左移滚动，超出阈值的高峰段亮橙预警。',
    dataKeys: ['label', 'unit', 'threshold', 'points', 'seed', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'live-pulse data');
      return {label: text(input.label, '示例接口延迟', 'live-pulse.label', 40), unit: text(input.unit, 'ms', 'live-pulse.unit', 12), threshold: number(input.threshold, 300, 'live-pulse.threshold', 1, MAX), points: number(input.points, 60, 'live-pulse.points', 16, 120, true), seed: number(input.seed, 7, 'live-pulse.seed', 1, 9999, true), caption: text(input.caption, '持续滚动的示例波形，不是真实监控。', 'live-pulse.caption', 160)};
    }
  },
  {
    id: 'donut-arc', name: '环形图扇区展开', category: '分布关系',
    description: '各扇区顺时针依次铺满，环心放总数并支持悬停高亮。',
    dataKeys: ['label', 'unit', 'items', 'centerLabel', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'donut-arc data');
      const items = pairs(input.items, [{label: '直接访问', value: 42}, {label: '搜索', value: 28}, {label: '推荐', value: 18}, {label: '其他', value: 12}], 'donut-arc.items', 2, 10);
      if (items.some(item => item.value < 0) || items.reduce((sum, item) => sum + item.value, 0) <= 0) throw DSH('donut-arc.items values must be non-negative and sum above zero');
      return {label: text(input.label, '示例流量来源', 'donut-arc.label', 40), unit: text(input.unit, '次', 'donut-arc.unit', 12), items, centerLabel: text(input.centerLabel, '合计', 'donut-arc.centerLabel', 16), caption: text(input.caption, '扇区依次铺满，悬停高亮；示例数据。', 'donut-arc.caption', 160)};
    }
  },
  {
    id: 'heatmap', name: '贡献度热力矩阵', category: '分布关系',
    description: '按周逐列波浪式点亮 5 档深浅色块，悬停展示当日明细。',
    dataKeys: ['label', 'weeks', 'values', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'heatmap data');
      const weeks = number(input.weeks, 26, 'heatmap.weeks', 4, 52, true);
      const values = input.values === undefined ? null : array(input.values, 'heatmap.values', 7, 7).map((row, day) => {
        const cells = array(row, `heatmap.values[${day}]`, weeks, weeks);
        return cells.map((cell, week) => number(cell, undefined, `heatmap.values[${day}][${week}]`, 0, 4, true));
      });
      return {label: text(input.label, '示例贡献度热力', 'heatmap.label', 40), weeks, values, caption: text(input.caption, '按周逐列点亮，悬停查看当日；示例数据。', 'heatmap.caption', 160)};
    }
  },
  {
    id: 'scatter-trend', name: '散点与趋势回归线', category: '分布关系',
    description: '数据点按序弹出定位后，再从左向右划出虚线趋势线。',
    dataKeys: ['label', 'xLabel', 'yLabel', 'points', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'scatter-trend data');
      const source = input.points === undefined ? [
        {x: 1, y: 2.2}, {x: 2, y: 3.1}, {x: 3, y: 2.8}, {x: 4, y: 4.6}, {x: 5, y: 4.1}, {x: 6, y: 5.9}, {x: 7, y: 6.4}, {x: 8, y: 7.2}, {x: 9, y: 6.8}, {x: 10, y: 8.1}
      ] : array(input.points, 'scatter-trend.points', 3, 60);
      const points = source.map((item, index) => {
        keys(item, ['x', 'y'], `scatter-trend.points[${index}]`);
        return {x: number(item.x, undefined, `scatter-trend.points[${index}].x`), y: number(item.y, undefined, `scatter-trend.points[${index}].y`)};
      });
      return {label: text(input.label, '示例散点回归', 'scatter-trend.label', 40), xLabel: text(input.xLabel, '投入', 'scatter-trend.xLabel', 20), yLabel: text(input.yLabel, '产出', 'scatter-trend.yLabel', 20), points, caption: text(input.caption, '点先弹出，虚线随后描绘；示例数据。', 'scatter-trend.caption', 160)};
    }
  },
  {
    id: 'conversion-funnel', name: '转化漏斗逐层收口', category: '分布关系',
    description: '梯形阶梯由上至下逐层展开收窄，右侧直标转化率。',
    dataKeys: ['label', 'unit', 'items', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'conversion-funnel data');
      const items = pairs(input.items, [{label: '访问', value: 1200}, {label: '注册', value: 860}, {label: '试用', value: 540}, {label: '付费', value: 280}, {label: '续费', value: 120}], 'conversion-funnel.items', 2, 8);
      if (items.some(item => item.value < 0) || items[0].value <= 0) throw DSH('conversion-funnel.items values must be non-negative with a positive first stage');
      return {label: text(input.label, '示例转化漏斗', 'conversion-funnel.label', 40), unit: text(input.unit, '人', 'conversion-funnel.unit', 12), items, caption: text(input.caption, '右侧标注相对首层与上一步的转化率；示例数据。', 'conversion-funnel.caption', 160)};
    }
  },
  {
    id: 'radar-morph', name: '多维能力雷达图', category: '分布关系',
    description: '能力多边形从圆心向外弹性张开，叠加虚线基准对比。',
    dataKeys: ['label', 'axes', 'series', 'baseline', 'max', 'caption'],
    normalize(input = {}) {
      keys(input, this.dataKeys, 'radar-morph data');
      const axes = input.axes === undefined ? ['响应', '稳定', '成本', '扩展', '易用', '清晰'] : array(input.axes, 'radar-morph.axes', 3, 8).map((entry, index) => text(entry, undefined, `radar-morph.axes[${index}]`, 12));
      const max = number(input.max, 100, 'radar-morph.max', 1, MAX);
      const readSeries = (entry, at) => {
        keys(entry, ['label', 'values'], at);
        return {label: text(entry.label, undefined, `${at}.label`, 24), values: numbers(entry.values, undefined, `${at}.values`, axes.length, axes.length).map((value, index) => number(value, undefined, `${at}.values[${index}]`, 0, max))};
      };
      const source = input.series === undefined ? [{label: '当前方案', values: [82, 74, 66, 58, 88, 79]}] : array(input.series, 'radar-morph.series', 1, 3);
      const series = source.map((entry, index) => readSeries(entry, `radar-morph.series[${index}]`));
      const baseline = input.baseline === undefined ? {label: '基准', values: [60, 62, 70, 55, 64, 66]} : readSeries(input.baseline, 'radar-morph.baseline');
      return {label: text(input.label, '示例能力雷达', 'radar-morph.label', 40), axes, series, baseline, max, caption: text(input.caption, '虚线为基准对比；示例数据。', 'radar-morph.caption', 160)};
    }
  }
]);

export const CHART_PRESET_IDS = Object.freeze(CHART_PRESETS.map(preset => preset.id));
export function chartPreset(id) {
  const preset = CHART_PRESETS.find(entry => entry.id === id);
  if (!preset) throw DSH(`unknown chart preset ${JSON.stringify(id)}; choose ${CHART_PRESET_IDS.join(', ')} or showcase`);
  return preset;
}
export function normalizeChartData(id, data = {}) {
  const preset = chartPreset(id);
  if (data !== undefined && !object(data)) throw DSH(`${id} data must be an object`);
  return preset.normalize(data ?? {});
}

// Plain-text fallback shared by the tool output and static preview. No data is
// invented here: values already come from the normalized preset data.
export function chartSummary(id, data) {
  const preset = chartPreset(id);
  if (id === 'kpi-count-up') return `${data.label}: ${data.prefix}${data.value}${data.suffix}${data.deltaLabel ? `，${data.deltaLabel} ${data.delta >= 0 ? '+' : ''}${data.delta}%` : ''}\n${data.caption}`;
  if (id === 'split-flap') return `${data.label}: ${data.value}\n${data.caption}`;
  if (id === 'kpi-sparkline') return `${data.label}: ${data.prefix}${data.value}${data.suffix}，${data.delta >= 0 ? '+' : ''}${data.delta}%\n趋势: ${data.spark.join(' → ')}\n${data.caption}`;
  if (id === 'arc-gauge') return `${data.label}: ${data.value} / ${data.max} ${data.unit}\n${data.caption}`;
  if (id === 'segmented-ratio') { const total = data.items.reduce((sum, item) => sum + item.value, 0); return `${data.label}: ${data.items.map(item => `${item.label} ${(item.value / total * 100).toFixed(1)}%`).join('，')}\n${data.caption}`; }
  if (id === 'bar-race') return `${data.label}: ${data.frames.map((frame, index) => `第 ${index + 1} 帧 ${frame.map(item => `${item.label} ${item.value}${data.unit}`).join('，')}`).join('；')}\n${data.caption}`;
  if (id === 'spotlight-multi-line' || id === 'crosshair-tooltip') return `${data.label}: ${data.series.map(entry => `${entry.label} ${entry.values.join('→')}`).join('；')}\n${data.caption}`;
  if (id === 'stacked-bars') return `${data.label}（${data.categories.join(' / ')}）: ${data.items.map(item => `${item.label} ${item.segments.join('+')}`).join('；')}\n${data.caption}`;
  if (id === 'waterfall') return `${data.label}: ${data.items.map(item => `${item.label} ${item.value >= 0 ? '+' : ''}${item.value}`).join('，')}；${data.totalLabel} ${data.items.reduce((sum, item) => sum + item.value, 0)}${data.unit}\n${data.caption}`;
  if (id === 'radar-morph') return `${data.label}: ${data.series.map(entry => `${entry.label} ${entry.values.join('/')}`).join('；')}；基准 ${data.baseline.values.join('/')}\n${data.caption}`;
  if (id === 'conversion-funnel') return `${data.label}: ${data.items.map(item => `${item.label} ${item.value}${data.unit}`).join(' → ')}\n${data.caption}`;
  if (id === 'scatter-trend') return `${data.label}: ${data.points.map(point => `(${point.x}, ${point.y})`).join('，')}\n${data.caption}`;
  if (id === 'heatmap') return `${data.label}: ${data.weeks} 周 × 7 天，强度 0..4\n${data.caption}`;
  if (id === 'live-pulse') return `${data.label}: 阈值 ${data.threshold}${data.unit}，${data.points} 个滚动采样点\n${data.caption}`;
  if (id === 'donut-arc') { const total = data.items.reduce((sum, item) => sum + item.value, 0); return `${data.centerLabel ?? '合计'} ${total}${data.unit}: ${data.items.map(item => `${item.label} ${item.value}`).join('，')}\n${data.caption}`; }
  return `${data.label}: ${(data.items ?? data.points ?? []).map(item => item.value !== undefined ? `${item.label} ${item.value}${data.unit ?? ''}` : `(${item.x}, ${item.y})`).join('，')}\n${data.caption ?? preset.description}`;
}

// Rows for the static HTML preview table; keeps a non-JS preview informative.
export function chartRows(id, data) {
  if (id === 'split-flap') return [['数值', String(data.value)]];
  if (id === 'kpi-count-up') return [['数值', `${data.prefix}${data.value}${data.suffix}`], [data.deltaLabel || '变化', `${data.delta >= 0 ? '+' : ''}${data.delta}%`]];
  if (id === 'kpi-sparkline') return [['数值', `${data.prefix}${data.value}${data.suffix}`], ['趋势', data.spark.join(' → ')]];
  if (id === 'arc-gauge') return [['数值', `${data.value} / ${data.max} ${data.unit}`]];
  if (id === 'segmented-ratio' || id === 'donut-arc' || id === 'conversion-funnel') {
    const total = data.items.reduce((sum, item) => sum + item.value, 0);
    return data.items.map(item => [item.label, String(item.value), total > 0 ? `${(item.value / total * 100).toFixed(1)}%` : '—']);
  }
  if (id === 'bar-race') return data.frames.at(-1).map(item => [item.label, `${item.value}${data.unit}`]);
  if (id === 'yoy-ghost') return data.current.map((item, index) => [item.label, String(item.value), String(data.previous[index]?.value ?? '—')]);
  if (id === 'stacked-bars') return data.items.map(item => [item.label, ...item.segments.map(String)]);
  if (id === 'waterfall') return data.items.map(item => [item.label, `${item.value >= 0 ? '+' : ''}${item.value}${data.unit}`]);
  if (id === 'spotlight-multi-line' || id === 'crosshair-tooltip') return data.x.map((label, index) => [label, ...data.series.map(entry => String(entry.values[index]))]);
  if (id === 'radar-morph') return data.axes.map((axis, index) => [axis, ...data.series.map(entry => String(entry.values[index])), String(data.baseline.values[index])]);
  if (id === 'scatter-trend') return data.points.map(point => [`(${point.x}, ${point.y})`]);
  if (id === 'heatmap') return [['范围', `${data.weeks} 周 × 7 天`]];
  if (id === 'live-pulse') return [['阈值', `${data.threshold}${data.unit}`], ['采样点', String(data.points)]];
  return (data.items ?? []).map(item => [item.label, String(item.value)]);
}
