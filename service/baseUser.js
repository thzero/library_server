import LibraryServerConstants from '../constants.js';

import Service from './index.js';

import NotImplementedError from '@thzero/library_common/errors/notImplemented.js';

class BaseUserService extends Service {
	constructor() {
		super();

		this._serviceAuth = null;
	}

	async init(injector) {
		await super.init(injector);

		this._serviceAuth = this._injector.getService(LibraryServerConstants.InjectorKeys.SERVICE_AUTH);
	}

	async fetch(correlationId, userId) {
		const validationCheckExternalIdResponse = this._serviceValidation.check(correlationId, this._serviceValidation.externalIdSchema, userId);
		if (this._hasFailed(validationCheckExternalIdResponse))
			return validationCheckExternalIdResponse;
		userId = this._validated(validationCheckExternalIdResponse, userId);

		const respositoryResponse = await this._repositoryUser.fetch(correlationId, userId);
		return respositoryResponse;
	}

	async fetchByExternalId(correlationId, externalUserId) {
		const validationCheckExternalIdResponse = this._serviceValidation.check(correlationId, this._serviceValidation.externalIdSchema, externalUserId);
		if (this._hasFailed(validationCheckExternalIdResponse))
			return validationCheckExternalIdResponse;
		externalUserId = this._validated(validationCheckExternalIdResponse, externalUserId);

		const respositoryResponse = await this._repositoryUser.fetchByExternalId(correlationId, externalUserId);
		return respositoryResponse;
	}

	async fetchByGamerId(correlationId, requestedGamerId) {
		const validationRequestedGamerIdResponse = this._serviceValidation.check(correlationId, this._serviceValidation.gamerIdSchema, requestedGamerId);
		if (this._hasFailed(validationRequestedGamerIdResponse))
			return validationRequestedGamerIdResponse;
		requestedGamerId = this._validated(validationRequestedGamerIdResponse, requestedGamerId);

		const respositoryResponse = await this._repositoryUser.fetchByGamerId(correlationId, requestedGamerId);
		return respositoryResponse;
	}

	async fetchByGamerTag(correlationId, requestedUserGamerTag) {
		const validationRequestedGamerTagResponse = this._serviceValidation.check(correlationId, this._serviceValidation.gamerTagSchema, requestedUserGamerTag);
		if (this._hasFailed(validationRequestedGamerTagResponse))
			return validationRequestedGamerTagResponse;
		requestedUserGamerTag = this._validated(validationRequestedGamerTagResponse, requestedUserGamerTag);

		const respositoryResponse = await this._repositoryUser.fetchByGamerTag(correlationId, requestedUserGamerTag);
		return respositoryResponse;
	}

	async refreshSettings(correlationId, params) {
		const validationCheckExternalIdResponse = this._serviceValidation.check(correlationId, this._serviceValidation.settingsRefreshSchema, params);
		if (this._hasFailed(validationCheckExternalIdResponse))
			return validationCheckExternalIdResponse;
		params = this._validated(validationCheckExternalIdResponse, params);

		const respositoryResponse = await this._repositoryUser.refreshSettings(correlationId, params.userId);
		return respositoryResponse;
	}

	async update(correlationId, externalUser) {
		const validationCheckExternalUserResponse = this._serviceValidation.check(correlationId, this._serviceValidation.externalUserSchema, externalUser);
		if (this._hasFailed(validationCheckExternalUserResponse))
			return validationCheckExternalUserResponse;
		externalUser = this._validated(validationCheckExternalUserResponse, externalUser);

		let user = null;
		const respositoryResponse = await this._repositoryUser.fetchByExternalId(correlationId, externalUser.id, true);
		if (this._hasSucceeded(respositoryResponse))
			user = respositoryResponse.results;

		if (!user) {
			user = this._initiateUser();
			user.id = externalUser.id;
			user.planId = this._getDefaultPlan();
			user.roles.push(this._getDefaultUserRole());
			this._initializeUser(user);
		}
		user.external = externalUser;
		if (externalUser) {
			if (String.isNullOrEmpty(user.email)) {
				if (!String.isNullOrEmpty(externalUser.email)) {
					user.email = externalUser.email;
				}
			}
		}

		const respositoryExternalResponse = await this._repositoryUser.updateFromExternal(correlationId, user.id, user, [ 'external', 'email' ]);
		return respositoryExternalResponse;
	}

	async updateSettings(correlationId, requestedSettings) {
		const validationCheckSettingsResponse = this._serviceValidation.check(correlationId, this._serviceValidation.settingRequestSchema(), requestedSettings);
		if (this._hasFailed(validationCheckSettingsResponse))
			return validationCheckSettingsResponse;
		requestedSettings = this._validated(validationCheckSettingsResponse, requestedSettings);

		const validationSettingsResponse = await this._updateSettingsValidation(correlationId, requestedSettings);
		if (this._hasFailed(validationSettingsResponse))
			return validationSettingsResponse;

		const updateSettingsResponse = await this._updateSettings(correlationId, requestedSettings);
		if (this._hasFailed(updateSettingsResponse))
			return updateSettingsResponse;

		const respositoryResponse = await this._repositoryUser.updateSettings(correlationId, requestedSettings.userId, requestedSettings.settings);
		return respositoryResponse;
	}

	async fetchByExternalIdForUser(correlationId, user, externalUserId) {
		return this._publicUnlessOwner(user, await this.fetchByExternalId(correlationId, externalUserId));
	}

	async fetchByGamerIdForUser(correlationId, user, requestedGamerId) {
		return this._publicUnlessOwner(user, await this.fetchByGamerId(correlationId, requestedGamerId));
	}

	async fetchByGamerTagForUser(correlationId, user, requestedUserGamerTag) {
		return this._publicUnlessOwner(user, await this.fetchByGamerTag(correlationId, requestedUserGamerTag));
	}

	async refreshSettingsForUser(correlationId, user, params) {
		const ownerResponse = this._validateOwner(correlationId, user, params ? params.userId : null, 'refreshSettingsForUser');
		if (this._hasFailed(ownerResponse))
			return ownerResponse;

		return await this.refreshSettings(correlationId, params);
	}

	async updateForUser(correlationId, user, externalUser) {
		const externalId = (user && user.external && user.external.id) ? user.external.id : (user ? user.id : null);
		if (!user || !externalUser || String.isNullOrEmpty(externalId) || (externalUser.id !== externalId))
			return this._error('BaseUserService', 'updateForUser', 'Not authorized.', null, null, null, correlationId);

		const profile = await this._verifiedProfile(correlationId, externalId);
		if (!profile)
			return this._error('BaseUserService', 'updateForUser', 'Unable to fetch the verified profile.', null, null, null, correlationId);

		return await this.update(correlationId, {
			id: externalId,
			name: profile.name ?? null,
			email: profile.email ?? null,
			picture: profile.picture ?? null
		});
	}

	async updateSettingsForUser(correlationId, user, requestedSettings) {
		const ownerResponse = this._validateOwner(correlationId, user, requestedSettings ? requestedSettings.userId : null, 'updateSettingsForUser');
		if (this._hasFailed(ownerResponse))
			return ownerResponse;

		return await this.updateSettings(correlationId, requestedSettings);
	}

	async _verifiedProfile(correlationId, externalId) {
		if (!this._serviceAuth || (typeof this._serviceAuth.getUser !== 'function'))
			return null;

		return await this._serviceAuth.getUser(correlationId, externalId);
	}

	_publicUser(value) {
		if (!value)
			return value;

		return {
			id: value.id,
			gamerId: value.gamerId ?? null,
			settings: { gamerTag: (value.settings && value.settings.gamerTag) ? value.settings.gamerTag : null },
			external: value.external ? { name: value.external.name ?? null, picture: value.external.picture ?? null } : null
		};
	}

	_publicUnlessOwner(user, response) {
		if (this._hasFailed(response) || !response.results)
			return response;
		if (user && !String.isNullOrEmpty(user.id) && (user.id === response.results.id))
			return response;

		response.results = this._publicUser(response.results);
		return response;
	}

	_validateOwner(correlationId, user, userId, method) {
		if (!user || String.isNullOrEmpty(user.id) || (user.id !== userId))
			return this._error('BaseUserService', method, 'Not authorized.', null, null, null, correlationId);

		return this._success(correlationId);
	}

	_updateSettings(correlationId, requestedSettings) {
		return this._success(correlationId);
	}

	_updateSettingsValidation(correlationId, requestedSettings) {
		return this._success(correlationId);
	}

	_getDefaultPlan() {
		throw new NotImplementedError();
	}

	_getDefaultUserRole() {
		throw new NotImplementedError();
	}

	_initializeUser(user) {
	}

	get _repositoryUser() {
		throw new NotImplementedError();
	}
}

export default BaseUserService;
