--!strict
-- Sliding-window rate limiter per player (server side). Never rely on client-side throttling.
local RateLimiter = {}

local windows: { [number]: { number } } = {}

function RateLimiter.allow(userId: number, limit: number, windowSeconds: number): boolean
	local now = os.clock()
	local list = windows[userId] or {}
	local fresh = {}
	for _, t in list do
		if now - t < windowSeconds then
			table.insert(fresh, t)
		end
	end
	if #fresh >= limit then
		windows[userId] = fresh
		return false
	end
	table.insert(fresh, now)
	windows[userId] = fresh
	return true
end

function RateLimiter.forget(userId: number)
	windows[userId] = nil
end

return RateLimiter
