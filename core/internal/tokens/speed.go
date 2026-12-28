package tokens

import (
	"sort"

	"winch.spacevibe.dev/core/internal/usage"
)

const (
	// leastTimed is how many replies a median needs, and leastStarts how many sessions: fewer say nothing.
	leastTimed  = 10
	leastStarts = 5
	// leastOutput is the shortest reply, in tokens, that has a rate: in a shorter one the wait is nearly all of its time.
	leastOutput = 100
)

// Median is the middle of what was timed. Value is null when Count is too few to say one.
type Median struct {
	Value *float64 `json:"value"`
	Count int      `json:"count"`
}

// ModelSpeed is the part of one model in a Speed, which leans on the model more than on the app.
type ModelSpeed struct {
	Model   string `json:"model"`
	Latency Median `json:"latency"`
	Rate    Median `json:"rate"`
}

// Speed is how fast one agent was in one ADE. All but the latency of Codex is worked out from the times of log records
// (activity.ReplyTime, activity.StartTime), and the two agents are not timed alike.
type Speed struct {
	CLI usage.CLI `json:"cli"`
	// Latency is in ms, Rate in output tokens a second over the whole request, the wait included, and Start in ms.
	Latency Median `json:"latency"`
	Rate    Median `json:"rate"`
	Start   Median `json:"start"`
	// Models are those with a median, the most used first.
	Models []ModelSpeed `json:"models"`
}

// ADERow is the row of one ADE, with its speed by agent in the order of CLIs.
type ADERow struct {
	Row
	Speeds []Speed `json:"speeds"`
}

type timed struct{ waits, rates []float64 }

type speedKey struct {
	ade string
	cli usage.CLI
}

type speedTally struct {
	models map[string]*timed
	starts []float64
}

type speeds map[speedKey]*speedTally

func (s speeds) at(ade string, cli usage.CLI) *speedTally {
	key := speedKey{ade, cli}
	if s[key] == nil {
		s[key] = &speedTally{models: map[string]*timed{}}
	}
	return s[key]
}

func (s speeds) reply(ade string, cli usage.CLI, u use) {
	models := s.at(ade, cli).models
	if models[u.Model] == nil {
		models[u.Model] = &timed{}
	}
	m := models[u.Model]
	if u.Wait > 0 {
		m.waits = append(m.waits, float64(u.Wait))
	}
	if u.Took > 0 && u.Usage.Output >= leastOutput {
		m.rates = append(m.rates, u.Usage.Output*1000/float64(u.Took))
	}
}

func (s speeds) start(ade string, cli usage.CLI, ms int) {
	t := s.at(ade, cli)
	t.starts = append(t.starts, float64(ms))
}

func (s speeds) of(ade string) []Speed {
	out := []Speed{}
	for _, cli := range []usage.CLI{usage.Claude, usage.Codex} {
		t := s[speedKey{ade, cli}]
		if t == nil {
			continue
		}
		speed := Speed{CLI: cli, Start: medianOf(t.starts, leastStarts), Models: []ModelSpeed{}}
		var all timed
		for model, m := range t.models {
			all.waits, all.rates = append(all.waits, m.waits...), append(all.rates, m.rates...)
			one := ModelSpeed{Model: model, Latency: medianOf(m.waits, leastTimed), Rate: medianOf(m.rates, leastTimed)}
			if one.Latency.Value != nil || one.Rate.Value != nil {
				speed.Models = append(speed.Models, one)
			}
		}
		sort.Slice(speed.Models, func(i, j int) bool {
			a, b := speed.Models[i], speed.Models[j]
			if a.Latency.Count != b.Latency.Count {
				return a.Latency.Count > b.Latency.Count
			}
			return a.Model < b.Model
		})
		speed.Latency, speed.Rate = medianOf(all.waits, leastTimed), medianOf(all.rates, leastTimed)
		out = append(out, speed)
	}
	return out
}

func medianOf(values []float64, least int) Median {
	m := Median{Count: len(values)}
	if len(values) < least {
		return m
	}
	sort.Float64s(values)
	middle := values[len(values)/2]
	if len(values)%2 == 0 {
		middle = (middle + values[len(values)/2-1]) / 2
	}
	m.Value = &middle
	return m
}
