import React from "react";
import renderer, { act } from "react-test-renderer";
import { LineChart, BarChart } from "../components/Chart";

describe("Chart smoke", () => {
  it("LineChart renderiza com N pontos sem lançar", () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<LineChart data={[1, 5, 3, 8, 2]} />);
    });
    expect(tree!.toJSON()).toBeTruthy();
  });

  it("LineChart com 0/1 ponto não quebra", () => {
    act(() => { renderer.create(<LineChart data={[]} />); });
    act(() => { renderer.create(<LineChart data={[42]} />); });
  });

  it("BarChart renderiza N barras sem lançar", () => {
    let tree: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<BarChart data={[3, 7, 1, 9]} />);
    });
    expect(tree!.toJSON()).toBeTruthy();
  });

  it("BarChart vazio não quebra", () => {
    act(() => { renderer.create(<BarChart data={[]} />); });
  });

  it("BarChart renderiza um Rect por valor (sem overflow de contagem)", () => {
    const data = [3, 7, 1, 9, 2, 5];
    let tree: any;
    act(() => { tree = renderer.create(<BarChart data={data} />); });
    const json: any = tree.toJSON();
    const rects = JSON.stringify(json).match(/"type":"rect"/g) || [];
    expect(rects.length).toBe(data.length);
  });
});
