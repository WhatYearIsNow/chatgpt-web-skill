import vm from 'node:vm';
import { SEL } from '../lib/selectors.mjs';

export function fixture({
  users = [],
  assistants = [],
  complete = true,
  stop = false,
  body = '',
  draft = '',
  attachment = false,
  hiddenTemplate = false, // 水合期短暂出现的隐藏附件占位模板（不算附件）
} = {}) {
  const renderedChip = { closest: () => null, getClientRects: () => [{}] };
  const hiddenChip = { closest: (s) => (s === '[hidden]' ? {} : null), getClientRects: () => [] };
  const chips = [...(attachment ? [renderedChip] : []), ...(hiddenTemplate ? [hiddenChip] : [])];
  const element = (spec) => ({
    innerText: spec.text || '',
    textContent: spec.raw ?? spec.text ?? '',
    getAttribute: (key) => (key === 'data-chatgpt-search-unit-key' ? spec.key : null),
    compareDocumentPosition: (other) => (spec.order < other.order ? 4 : 2),
    querySelector: () => (spec.markdown ? { innerText: spec.markdown } : null),
    order: spec.order,
  });
  const userNodes = users.map(element);
  const assistantNodes = assistants.map(element);
  const buttons = stop ? [{ getAttribute: () => 'Stop generating' }] : [];
  const turns = [{ getAttribute: () => (complete ? 'complete' : 'streaming') }];
  const document = {
    body: { innerText: body },
    querySelectorAll(selector) {
      if (selector === SEL.userMsg) return userNodes;
      if (selector === SEL.assistant) return assistantNodes;
      if (selector === SEL.turn) return turns;
      if (selector === 'button') return buttons;
      if (selector === SEL.attachChip) return chips;
      throw new Error(`夹具没有实现选择器：${selector}`);
    },
    querySelector(selector) {
      if (selector.startsWith('textarea')) return { value: draft };
      if (selector === '[contenteditable="true"]') return null;
      if (selector === SEL.attachChip) return attachment ? renderedChip : null;
      throw new Error(`夹具没有实现选择器：${selector}`);
    },
  };
  return {
    evaluate: async (expression) => vm.runInNewContext(expression, { document }),
    waitForFunction: async (expression) => {
      if (!vm.runInNewContext(expression, { document })) throw new Error('等待条件未满足');
    },
  };
}
