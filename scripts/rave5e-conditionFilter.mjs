const RAVE_COMPARISONS = {
	raveExists: 'Exists', raveDefined: 'Defined', raveTruthy: 'Truthy', raveIncludes: 'Includes',
	raveGt: 'NumericGreaterThan', raveGte: 'NumericGreaterThanEqual',
	raveLt: 'NumericLessThan', raveLte: 'NumericLessThanEqual',
};

export function getDnd5eGroupOperators() {
	return Object.keys(game.dnd5e.Filter.OPERATOR_FUNCTIONS);
}

export function getDnd5eConditionOperatorOptions(includeRave = true) {
	const native = Object.keys(game.dnd5e.Filter.COMPARISON_FUNCTIONS).map((value) =>
		DND5E_CONDITION_OPERATOR_OPTIONS.find((option) => option.value === value)
			?? { value, label: value.capitalize(), hint: '' });
	if (includeRave) native.push(...Object.entries(RAVE_COMPARISONS).map(([value, name]) => ({
		value, label: `${name.capitalize()} (Rave)`, hint: `RAVE5E.Editor.Operator.${name}Hint`,
	})));
	return native;
}

export const DND5E_CONDITION_OPERATOR_OPTIONS = [
	['exact', 'RAVE5E.Editor.Operator.EqualsHint'],
	['contains', 'RAVE5E.Editor.Operator.ContainsHint'],
	['icontains', 'RAVE5E.Editor.Operator.IContainsHint'],
	['startswith', 'RAVE5E.Editor.Operator.StartsWithHint'],
	['istartswith', 'RAVE5E.Editor.Operator.IStartsWithHint'],
	['endswith', 'RAVE5E.Editor.Operator.EndsWithHint'],
	['iendswith', 'RAVE5E.Editor.Operator.IEndsWithHint'],
	['empty', 'RAVE5E.Editor.Operator.EmptyHint'],
	['has', 'RAVE5E.Editor.Operator.HasHint'],
	['hasany', 'RAVE5E.Editor.Operator.HasAnyHint'],
	['hasall', 'RAVE5E.Editor.Operator.HasAllHint'],
	['subsetof', 'RAVE5E.Editor.Operator.SubsetOfHint'],
	['in', 'RAVE5E.Editor.Operator.InHint'],
	['gt', 'RAVE5E.Editor.Operator.GreaterThanHint'],
	['gte', 'RAVE5E.Editor.Operator.GreaterThanEqualHint'],
	['lt', 'RAVE5E.Editor.Operator.LessThanHint'],
	['lte', 'RAVE5E.Editor.Operator.LessThanEqualHint'],
].map(([value, hint]) => ({
	value,
	label: ['contains', 'startswith', 'endswith'].includes(value)
		? `${value.capitalize()} (case sensitive)`
		: ['icontains', 'istartswith', 'iendswith'].includes(value) ? value.slice(1).capitalize() : value.capitalize(),
	hint,
}));

export function isValidDnd5eFilter(filter, allowRave = true, depth = 0) {
	if (depth > 24) return false;
	const valid = (entry) => isValidDnd5eFilter(entry, allowRave, depth + 1);
	if (Array.isArray(filter)) return filter.every(valid);
	if (!foundry.utils.isPlainObject(filter)) return false;
	if (foundry.utils.isEmpty(filter)) return true;
	const { k: key, o: operator = 'exact', v: value } = filter;
	if (Object.hasOwn(game.dnd5e.Filter.OPERATOR_FUNCTIONS, operator)) {
		if (operator === 'NOT') return foundry.utils.isPlainObject(value) && !foundry.utils.isEmpty(value) && valid(value);
		return Array.isArray(value) && value.every((entry) => !Array.isArray(entry) && !foundry.utils.isEmpty(entry) && valid(entry));
	}
	const native = game.dnd5e.Filter.COMPARISON_FUNCTIONS;
	if (!Object.hasOwn(native, operator)
		&& !(allowRave && Object.hasOwn(RAVE_COMPARISONS, operator))) return false;
	if (typeof key !== 'string' || !key.trim()) return false;
	if (operator === 'empty') return !Object.hasOwn(filter, 'v') || typeof value === 'boolean';
	if (['raveExists', 'raveDefined', 'raveTruthy'].includes(operator)) return typeof value === 'boolean';
	if (['hasany', 'hasall'].includes(operator)) return (Array.isArray(value) || value instanceof Set)
		&& Array.from(value).every((entry) => !foundry.utils.isPlainObject(entry) || valid(entry));
	if (operator === 'has' && foundry.utils.isPlainObject(value)) return valid(value);
	return true;
}

export function normalizeDnd5eFilter(filter, depth = 0) {
	if (depth > 24) return foundry.utils.deepClone(filter);
	const normalize = (entry) => normalizeDnd5eFilter(entry, depth + 1);
	const normalizeLegacy = (entry) => {
		if (foundry.utils.isPlainObject(entry) && foundry.utils.isEmpty(entry)) return { o: 'AND', v: [] };
		if (!Array.isArray(entry) && !foundry.utils.isPlainObject(entry)) return { o: 'OR', v: [] };
		const result = normalize(entry);
		return isValidDnd5eFilter(result) ? result : { o: 'OR', v: [] };
	};
	if (Array.isArray(filter)) return { o: 'AND', v: filter.map(normalize) };
	if (!foundry.utils.isPlainObject(filter)) return filter ?? {};
	if (foundry.utils.isEmpty(filter)) return {};
	if (Object.hasOwn(game.dnd5e.Filter.OPERATOR_FUNCTIONS, filter.o)) {
		return { ...foundry.utils.deepClone(filter), v: filter.o === 'NOT' ? normalize(filter.v)
			: Array.isArray(filter.v) ? filter.v.map(normalize) : filter.v };
	}
	if (typeof filter.k === 'string') {
		const result = foundry.utils.deepClone(filter);
		if (filter.o === 'has' && foundry.utils.isPlainObject(filter.v)) result.v = normalize(filter.v);
		if (['hasany', 'hasall'].includes(filter.o) && Array.isArray(filter.v)) result.v = filter.v.map((entry) =>
			foundry.utils.isPlainObject(entry) ? normalize(entry) : entry);
		return result;
	}
	if (Array.isArray(filter.all)) return { o: 'AND', v: filter.all.map(normalizeLegacy) };
	if (Array.isArray(filter.any)) return { o: 'OR', v: filter.any.map(normalizeLegacy) };
	if (filter.not !== undefined) {
		const negated = { o: 'NOT', v: normalizeLegacy(filter.not) };
		return typeof filter.not?.path === 'string' && !('exists' in filter.not)
			? { o: 'AND', v: [{ k: filter.not.path, o: 'raveDefined', v: true }, negated] } : negated;
	}
	if (typeof filter.path !== 'string') return foundry.utils.deepClone(filter);
	const key = filter.path;
	if ('exists' in filter) return { k: key, o: 'raveExists', v: Boolean(filter.exists) };
	const guard = { k: key, o: 'raveDefined', v: true };
	if ('eq' in filter || 'ne' in filter) {
		const exact = { k: key, o: 'exact', v: 'eq' in filter ? filter.eq : filter.ne };
		return { o: 'AND', v: [guard, 'eq' in filter ? exact : { o: 'NOT', v: exact }] };
	}
	for (const operator of ['gt', 'gte', 'lt', 'lte']) {
		if (operator in filter) return { o: 'AND', v: [guard, { k: key, o: `rave${operator.capitalize()}`, v: filter[operator] }] };
	}
	if (Array.isArray(filter.in)) return { o: 'AND', v: [guard, { k: key, o: 'in', v: filter.in }] };
	if ('includes' in filter) return { k: key, o: 'raveIncludes', v: filter.includes };
	return { k: key, o: 'raveTruthy', v: true };
}

export function evaluateDnd5eFilter(filter, data, { readPath = foundry.utils.getProperty,
	pathExists = foundry.utils.hasProperty } = {}) {
	if (!isValidDnd5eFilter(filter)) return false;
	try {
		if (!containsRaveFilter(filter) && readPath === foundry.utils.getProperty) return new game.dnd5e.Filter.Filter(filter).check(data);
		const check = (entry, context) => {
			if (foundry.utils.isEmpty(entry)) return true;
			const { k, o = 'exact', v } = entry;
			if (Array.isArray(entry) || Object.hasOwn(game.dnd5e.Filter.OPERATOR_FUNCTIONS, o)) {
				const children = Array.isArray(entry) ? entry : o === 'NOT' ? [v] : v;
				const results = {};
				const values = children.map((child, index) => {
					Object.defineProperty(results, index, { get: () => check(child, context) });
					return { k: `results.${index}`, v: true };
				});
				return new game.dnd5e.Filter.Filter({ o: Array.isArray(entry) ? 'AND' : o,
					v: o === 'NOT' ? values[0] : values }).check({ results });
			}
			const value = readPath(context, k);
			if (o === 'raveExists') return pathExists(context, k) === v;
			if (o === 'raveDefined') return (value !== undefined) === v;
			if (o === 'raveTruthy') return Boolean(value) === v;
			if (o === 'raveIncludes') {
				if (typeof value === 'string') return value.includes(v);
				return (Array.isArray(value) || value instanceof Set)
					&& Array.from(value).some((member) => foundry.utils.equals(member, v));
			}
			if (['raveGt', 'raveGte', 'raveLt', 'raveLte'].includes(o)) {
				const left = Number(value), right = Number(v);
				return Number.isFinite(left) && Number.isFinite(right)
					&& new game.dnd5e.Filter.Filter({ k: 'value', o: o.slice(4).toLowerCase(), v: right }).check({ value: left });
			}
			if (['has', 'hasany', 'hasall'].includes(o) && containsRaveFilter(v)) {
				const has = (expected) => foundry.utils.isPlainObject(expected)
					? (Array.isArray(value) || value instanceof Set) && Array.from(value).some((member) => check(expected, member))
					: new game.dnd5e.Filter.Filter({ k: 'value', o: 'has', v: expected }).check({ value });
				return o === 'has' ? has(v) : o === 'hasany' ? Array.from(v).some(has) : Array.from(v).every(has);
			}
			return new game.dnd5e.Filter.Filter({ ...entry, k: 'value' }).check({ value });
		};
		return check(filter, data);
	} catch (_err) {
		return false;
	}
}

function containsRaveFilter(value) {
	if (Array.isArray(value)) return value.some(containsRaveFilter);
	if (!foundry.utils.isPlainObject(value)) return false;
	return Object.hasOwn(RAVE_COMPARISONS, value.o) || containsRaveFilter(value.v);
}

export function initializeDnd5eConditionFilterEditor(app, root, openEditor) {
	if (!root || root.dataset.rave5eConditionFilterReady) return;
	root.dataset.rave5eConditionFilterReady = 'true';
	root.addEventListener('edit', (event) => {
		const input = event.target?.closest?.('filters-input[name="conditions"], filters-input[name$=".conditions"]');
		if (!input || !root.contains(input)) return;
		event.preventDefault();
		openEditor({ app, input });
	});
}
