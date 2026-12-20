(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NibMarketplace = api;
}(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';

  const MARKETPLACE_URL = 'https://raw.githubusercontent.com/msz0/Nib/main/plugins/registry.json';

  function cleanMarketplace(plugins) {
    if (!Array.isArray(plugins)) return [];
    const seen = new Set();
    return plugins.filter(plugin => {
      if (!plugin || typeof plugin !== 'object'
        || typeof plugin.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(plugin.id)
        || typeof plugin.name !== 'string' || plugin.name.trim().length < 1 || plugin.name.trim().length > 32
        || (plugin.desc != null && typeof plugin.desc !== 'string')
        || (plugin.desc != null && plugin.desc.length > 80)
        || typeof plugin.code !== 'string' || plugin.code.trim().length < 1 || plugin.code.length > 20000) return false;
      if (seen.has(plugin.id)) return false;
      seen.add(plugin.id);
      return true;
    }).slice(0, 50).map(plugin => ({
      id: plugin.id,
      name: plugin.name.trim(),
      desc: (plugin.desc || 'Nib curated plugin').trim(),
      ...(typeof plugin.iconKey === 'string' && /^[a-z][a-z0-9_-]{0,23}$/.test(plugin.iconKey) ? { iconKey: plugin.iconKey } : {}),
      code: plugin.code
    }));
  }

  return { MARKETPLACE_URL, cleanMarketplace };
}));
