--!strict
--[[
	Minimal session-locked profile storage on DataStoreService.
	RECOMMENDATION: replace with ProfileStore (MIT) once vetted — see THIRD_PARTY_NOTICES.md.
	Safety rules implemented here:
	  * never overwrite data after a failed load (profile becomes read-only for the session)
	  * session lock (another server holding a fresh lock => load refused)
	  * autosave + save on leave/shutdown
]]
local DataStoreService = game:GetService("DataStoreService")
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")

local DataService = {}

export type Profile = { coins: number, xp: number, discoveries: { [string]: boolean }, receipts: { [string]: boolean }, owned: { [string]: boolean }, _v: number }
type Session = { profile: Profile, sessionId: string, persist: boolean }

local STORE_NAME = "TypeAnythingProfiles_v1"
local LOCK_SECONDS = 150
local store = DataStoreService:GetDataStore(STORE_NAME)
local sessions: { [number]: Session } = {}

local function default(): Profile
	return { coins = 0, xp = 0, discoveries = {}, receipts = {}, owned = {}, _v = 1 }
end

local function key(userId: number): string
	return "u_" .. tostring(userId)
end

function DataService.load(player: Player): Profile
	local sessionId = HttpService:GenerateGUID(false)
	local locked = false
	local ok, data = pcall(function()
		return store:UpdateAsync(key(player.UserId), function(old: any)
			local rec = old or { profile = default() }
			if rec.lock and rec.lock.id ~= sessionId and os.time() - rec.lock.t < LOCK_SECONDS then
				locked = true
				return nil -- cancel the write
			end
			rec.lock = { id = sessionId, t = os.time() }
			return rec
		end)
	end)
	if not ok or locked or type(data) ~= "table" or type(data.profile) ~= "table" then
		-- Do NOT persist: avoids overwriting valid data after a temporary failure.
		sessions[player.UserId] = { profile = default(), sessionId = sessionId, persist = false }
		warn("[DataService] load failed/locked for", player.UserId, "- session is read-only")
		return sessions[player.UserId].profile
	end
	sessions[player.UserId] = { profile = data.profile :: Profile, sessionId = sessionId, persist = true }
	return data.profile :: Profile
end

function DataService.get(player: Player): Profile?
	local s = sessions[player.UserId]
	return s and s.profile
end

function DataService.isPersistent(player: Player): boolean
	local s = sessions[player.UserId]
	return s ~= nil and s.persist
end

function DataService.save(player: Player, release: boolean): boolean
	local s = sessions[player.UserId]
	if not s or not s.persist then return false end
	local ok = pcall(function()
		store:UpdateAsync(key(player.UserId), function(old: any)
			if old and old.lock and old.lock.id ~= s.sessionId then return nil end -- lost the lock: never overwrite
			return { profile = s.profile, lock = if release then nil else { id = s.sessionId, t = os.time() } }
		end)
	end)
	return ok
end

function DataService.init()
	Players.PlayerAdded:Connect(function(p) DataService.load(p) end)
	for _, p in Players:GetPlayers() do task.spawn(DataService.load, p) end
	Players.PlayerRemoving:Connect(function(p)
		DataService.save(p, true)
		sessions[p.UserId] = nil
	end)
	task.spawn(function()
		while true do
			task.wait(120)
			for _, p in Players:GetPlayers() do task.spawn(DataService.save, p, false) end
		end
	end)
	game:BindToClose(function()
		for _, p in Players:GetPlayers() do DataService.save(p, true) end
	end)
end

return DataService
