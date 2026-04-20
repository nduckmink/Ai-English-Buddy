/**
 * Agent Logger — shared logging utility for all agent tool handlers
 */

const ICONS: Record<string, string> = {
  recall_memory: '🧠',
  update_child_profile: '📝',
  save_session_summary: '💾',
  get_lesson_content: '📖',
  get_curriculum_map: '🗺️',
  navigate_to_lesson: '🧭',
  search_curriculum: '🔍',
  search_memory: '🔎',
  mark_node_mastered: '⭐',
  update_ai_notes: '📝',
  report_struggle: '⚠️',
};

export function agentLog(tool: string, action: string, data?: any) {
  const ts = new Date().toLocaleTimeString('vi-VN');
  const icon = ICONS[tool] || '🔧';
  const prefix = `${icon} [${ts}] AGENT/${tool}`;

  if (data) {
    console.log(`${prefix} → ${action}`, typeof data === 'string' ? data : JSON.stringify(data, null, 2));
  } else {
    console.log(`${prefix} → ${action}`);
  }
}
