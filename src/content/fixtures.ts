/** Shared manifest text used by mission fixtures. Data only: no logic. */

export const deployment = (name: string, image: string, replicas: number, opts: { port?: number; cpu?: number; wave?: number; label?: string; liveness?: boolean; namespace?: string } = {}) => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: ${name}${opts.namespace ? `
  namespace: ${opts.namespace}` : ''}${opts.wave === undefined ? '' : `
  annotations:
    argocd.argoproj.io/sync-wave: "${opts.wave}"`}
spec:
  replicas: ${replicas}
  selector:
    matchLabels:
      app: ${opts.label ?? name}
  template:
    metadata:
      labels:
        app: ${opts.label ?? name}
    spec:
      containers:
        - name: ${image.split(':')[0].split('/').pop()}
          image: ${image}
          ports:
            - containerPort: ${opts.port ?? 80}${opts.liveness ? `
          livenessProbe:
            httpGet:
              path: /healthz
              port: ${opts.port ?? 80}
            periodSeconds: 10` : ''}
          resources:
            requests:
              cpu: ${opts.cpu ?? 200}m
              memory: 128Mi
`

export const service = (name: string, selector: string, port: number, targetPort = port, wave?: number) => `apiVersion: v1
kind: Service
metadata:
  name: ${name}${wave === undefined ? '' : `
  annotations:
    argocd.argoproj.io/sync-wave: "${wave}"`}
spec:
  selector:
    app: ${selector}
  ports:
    - port: ${port}
      targetPort: ${targetPort}
`

export const chart = (root: string, replicas = 2): Record<string, string> => ({
  [root + '/Chart.yaml']: `apiVersion: v2
name: web
description: Stateless web tier rendered by the KubeVerse Helm Factory
version: 0.3.0
appVersion: "1.27"
`,
  [root + '/values.yaml']: `replicaCount: ${replicas}
image:
  repository: nginx
  tag: ""
service:
  port: 80
  targetPort: 80
resources:
  cpu: 200m
  memory: 128Mi
`,
  [root + '/templates/deployment.yaml']: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}
  labels:
    app: {{ .Release.Name }}
    chart: {{ .Chart.Name }}-{{ .Chart.Version }}
spec:
  replicas: {{ .Values.replicaCount }}
  selector:
    matchLabels:
      app: {{ .Release.Name }}
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}
    spec:
      containers:
        - name: {{ .Chart.Name }}
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}"
          ports:
            - containerPort: {{ .Values.service.targetPort }}
          resources:
            requests:
              cpu: {{ .Values.resources.cpu | quote }}
              memory: {{ .Values.resources.memory | quote }}
`,
  [root + '/templates/service.yaml']: `{{- if .Values.service.port }}
apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}
spec:
  selector:
    app: {{ .Release.Name }}
  ports:
    - port: {{ .Values.service.port }}
      targetPort: {{ .Values.service.targetPort }}
{{- end }}
`,
})

export const twoNodes = [
  { name: 'worker-01', cpu: 1000, memory: 2048 },
  { name: 'worker-02', cpu: 1000, memory: 2048 },
]

export const k8sRefs = {
  deployment: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
  service: 'https://kubernetes.io/docs/concepts/services-networking/service/',
  nodes: 'https://kubernetes.io/docs/concepts/architecture/nodes/',
  eviction: 'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions',
  quota: 'https://kubernetes.io/docs/concepts/policy/resource-quotas/',
  probes: 'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/',
  endpointslices: 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/',
  scheduling: 'https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/',
  argoSync: 'https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/',
  argoWaves: 'https://argo-cd.readthedocs.io/en/stable/user-guide/sync-waves/',
  argoStatus: 'https://argo-cd.readthedocs.io/en/stable/user-guide/sync-options/',
  argoHelm: 'https://argo-cd.readthedocs.io/en/stable/user-guide/helm/',
  helmTemplates: 'https://helm.sh/docs/chart_template_guide/',
  helmValues: 'https://helm.sh/docs/chart_template_guide/values_files/',
  helmRollback: 'https://helm.sh/docs/helm/helm_rollback/',
}
