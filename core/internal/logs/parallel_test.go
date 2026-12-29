package logs

import (
	"context"
	"errors"
	"slices"
	"sync/atomic"
	"testing"
	"time"
)

func TestReadInOrder(t *testing.T) {
	var got []int
	err := ReadInOrder(context.Background(), 50, func(_ context.Context, i int) int {
		time.Sleep(time.Duration(50-i) * 20 * time.Microsecond) // later logs are done first
		return i * 2
	}, func(i, v int) error {
		if v != i*2 {
			t.Errorf("result of %d = %d", i, v)
		}
		got = append(got, i)
		return nil
	})
	if err != nil || len(got) != 50 || !slices.IsSorted(got) {
		t.Errorf("err %v, order %v", err, got)
	}
}

func TestReadInOrderStops(t *testing.T) {
	want := errors.New("stop")
	var running atomic.Int64
	read := func(ctx context.Context, i int) int {
		running.Add(1)
		defer running.Add(-1)
		return i
	}
	if err := ReadInOrder(context.Background(), 1000, read, func(i, _ int) error {
		if i == 3 {
			return want
		}
		return nil
	}); err != want {
		t.Errorf("err = %v", err)
	}
	if n := running.Load(); n != 0 {
		t.Errorf("%d reads outlived the call", n)
	}
	ctx, cancel := context.WithCancel(context.Background())
	calls := 0
	err := ReadInOrder(ctx, 1000, read, func(i, _ int) error {
		if calls++; i == 5 {
			cancel()
		}
		return nil
	})
	if !errors.Is(err, context.Canceled) || calls != 6 {
		t.Errorf("err = %v after %d calls", err, calls)
	}
}

func TestReadInOrderPassesAPanicOn(t *testing.T) {
	defer func() {
		if p := recover(); p != "boom" {
			t.Errorf("recovered %v", p)
		}
	}()
	_ = ReadInOrder(context.Background(), 100, func(_ context.Context, i int) int {
		if i == 7 {
			panic("boom")
		}
		return i
	}, func(int, int) error { return nil })
	t.Error("the panic was lost")
}
