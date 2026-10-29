export const CRITICAL_THRESHOLD_TYPE = 'rave5e.criticalThreshold';

// Native preparation collects the rule; native filters evaluate it against each attack.
export function registerCriticalThresholdRule() {
	const native = CONFIG.ActiveEffect.changeTypes['dnd5e.bonus'];
	if (!native) return;
	CONFIG.ActiveEffect.changeTypes[CRITICAL_THRESHOLD_TYPE] = {
		...native,
		label: 'RAVE5E.ChangeTypes.criticalThreshold',
	};
	Hooks.on('dnd5e.postBuildAttackRollConfig', applyCriticalThresholdRules);
}

export function applyCriticalThresholdRules(process, config) {
	const activity = process.subject;
	if (activity?.type !== 'attack' || !config.data || !config.options) return;
	const current = config.options.criticalSuccess;
	if (!Number.isFinite(current)) return;
	const rules = game.dnd5e.documents.AppliedRules
		.collect(`attack:${CRITICAL_THRESHOLD_TYPE}`, activity.actor, activity.item)
		.filterWith(config.data);
	let adjustment = 0;
	for (const rule of rules) {
		if (typeof rule.value !== 'string' && typeof rule.value !== 'number') continue;
		if (`${rule.value}`.trim() === '') continue;
		const value = Number(rule.value);
		if (Number.isSafeInteger(value)) adjustment += value;
	}
	config.options.criticalSuccess = current + adjustment;
}
